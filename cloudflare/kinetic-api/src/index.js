/**
 * kinetic-api: the only door to Kinetic's D1 database and R2 media.
 *  POST /q      {sql, params}          one statement            (server key)
 *  POST /batch  {stmts:[{sql,params}]} a transaction            (server key)
 *  PUT|GET|DELETE /o/<key>             any object in MEDIA      (server key)
 *  PUT /b/<key>                        an object in BACKUPS     (server key)
 *  GET /img/<key>                      public images (img/...), cached for a year: keys never change
 *  PUT /up/<key>?exp=&sig=             direct upload from the admin (a phone photo can pass Vercel's 4.5 MB),
 *                                      allowed by an HMAC the server signs: sig = HMAC(API_KEY, key + "." + exp)
 */
const MAX_UPLOAD = 40 * 1024 * 1024;
const ORIGINS = /^(https:\/\/([a-z0-9-]+\.)*(kineticstudiow\.com|kineticstudiow\.my\.id)|https:\/\/kineticstudiow-[a-z0-9-]+\.vercel\.app|http:\/\/localhost:\d+)$/;

const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", ...h } });
const cors = (req) => {
  const o = req.headers.get("origin") || "";
  return ORIGINS.test(o) ? { "access-control-allow-origin": o, "access-control-allow-methods": "PUT, OPTIONS", "access-control-allow-headers": "content-type", "vary": "origin" } : {};
};
const okKey = (req, env) => env.API_KEY && req.headers.get("x-kinetic-key") === env.API_KEY;

async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });

    if (p.startsWith("/img/") && (req.method === "GET" || req.method === "HEAD")) {
      const key = decodeURIComponent(p.slice(1));
      const cache = caches.default;
      const hit = await cache.match(req);
      if (hit) return hit;
      const obj = await env.MEDIA.get(key);
      if (!obj) return new Response("not found", { status: 404, headers: { "cache-control": "public, max-age=60" } });
      const res = new Response(obj.body, { headers: { "content-type": obj.httpMetadata?.contentType || "application/octet-stream", "cache-control": "public, max-age=31536000, immutable", etag: obj.httpEtag, "access-control-allow-origin": "*" } });
      ctx.waitUntil(cache.put(req, res.clone()));
      return res;
    }

    if (p.startsWith("/up/") && req.method === "PUT") {
      const key = decodeURIComponent(p.slice(4));
      const exp = Number(url.searchParams.get("exp"));
      const sig = url.searchParams.get("sig") || "";
      const h = cors(req);
      if (!key.startsWith("img/") || !exp || exp < Date.now() / 1000) return json({ error: "expired" }, 403, h);
      if (sig !== (await hmac(env.API_KEY, key + "." + exp))) return json({ error: "bad signature" }, 403, h);
      const len = Number(req.headers.get("content-length") || 0);
      if (len > MAX_UPLOAD) return json({ error: "too large" }, 413, h);
      await env.MEDIA.put(key, req.body, { httpMetadata: { contentType: req.headers.get("content-type") || "application/octet-stream" } });
      return json({ ok: true, key }, 200, h);
    }

    if (!okKey(req, env)) return json({ error: "unauthorized" }, 401);

    if (p === "/q" && req.method === "POST") {
      const { sql, params = [] } = await req.json();
      try {
        const r = await env.DB.prepare(sql).bind(...params).all();
        return json({ results: r.results, meta: r.meta });
      } catch (e) { return json({ error: String(e.message || e) }, 400); }
    }
    if (p === "/batch" && req.method === "POST") {
      const { stmts } = await req.json();
      try {
        const r = await env.DB.batch(stmts.map((s) => env.DB.prepare(s.sql).bind(...(s.params || []))));
        return json({ results: r.map((x) => ({ results: x.results, changes: x.meta?.changes })) });
      } catch (e) { return json({ error: String(e.message || e) }, 400); }
    }
    if (p.startsWith("/o/")) {
      const key = decodeURIComponent(p.slice(3));
      if (req.method === "PUT") { await env.MEDIA.put(key, req.body, { httpMetadata: { contentType: req.headers.get("content-type") || "application/octet-stream" } }); return json({ ok: true, key }); }
      if (req.method === "GET") { const o = await env.MEDIA.get(key); return o ? new Response(o.body, { headers: { "content-type": o.httpMetadata?.contentType || "application/octet-stream" } }) : json({ error: "not found" }, 404); }
      if (req.method === "DELETE") { await env.MEDIA.delete(key); return json({ ok: true }); }
    }
    if (p === "/list" && req.method === "GET") {
      const out = []; let cursor;
      do { const l = await env.MEDIA.list({ prefix: url.searchParams.get("prefix") || "", cursor, limit: 1000 }); out.push(...l.objects.map((o) => ({ key: o.key, size: o.size }))); cursor = l.truncated ? l.cursor : undefined; } while (cursor);
      return json({ objects: out });
    }
    if (p.startsWith("/b/") && req.method === "PUT") {
      await env.BACKUPS.put(decodeURIComponent(p.slice(3)), req.body); return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  },
};
