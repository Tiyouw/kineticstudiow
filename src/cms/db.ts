/**
 * Kinetic's own content store (server only): D1 + R2 behind the kinetic-api Worker. Replaces Sanity.
 * One row per document: `data` is the published version, `draft` the unpublished edit (same model as Sanity's drafts).
 */
const API = () => (process.env.KINETIC_API_URL ?? "").replace(/\/$/, "");
const KEY = () => process.env.KINETIC_API_KEY ?? "";

export const isConfigured = () => !!(API() && KEY());

export type Doc = { _id: string; _type: string; _createdAt?: string; _updatedAt?: string; [k: string]: unknown };
type Row = { id: string; type: string; data: string | null; draft: string | null; created_at: string; updated_at: string; published_at: string | null };

async function call<T>(path: string, body: unknown): Promise<T> {
  for (let i = 0; ; i++) {
    const res = await fetch(API() + path, {
      method: "POST",
      cache: "no-store",
      headers: { "x-kinetic-key": KEY(), "content-type": "application/json", "user-agent": "kinetic-site/1" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (res.ok && !json.error) return json;
    if (i < 2 && (res.status >= 500 || res.status === 429 || res.status === 404)) {
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      continue;
    }
    throw new Error(`kinetic-api ${path}: ${res.status} ${json.error ?? ""}`);
  }
}

export async function sql<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T[]> {
  return (await call<{ results: T[] }>("/q", { sql: query, params })).results;
}

export async function tx(stmts: { sql: string; params?: unknown[] }[]) {
  return (await call<{ results: { results: unknown[]; changes?: number }[] }>("/batch", { stmts })).results;
}

const parse = (s: string | null) => (s ? (JSON.parse(s) as Doc) : null);
const now = () => new Date().toISOString();

export type Versions = { id: string; type: string; published: Doc | null; draft: Doc | null; createdAt: string; updatedAt: string };

/** Every matching row as {published, draft}; `where` is SQL on the docs table. */
export async function rows(where = "1", params: unknown[] = []): Promise<Versions[]> {
  const r = await sql<Row>(`select * from docs where ${where}`, params);
  return r.map((x) => ({ id: x.id, type: x.type, published: parse(x.data), draft: parse(x.draft), createdAt: x.created_at, updatedAt: x.updated_at }));
}

/** The published version (or, with drafts, the draft laid over it). */
export async function getDoc(id: string, opts: { drafts?: boolean } = {}): Promise<Doc | null> {
  const [r] = await rows("id = ?", [id]);
  return r ? (opts.drafts ? r.draft ?? r.published : r.published) : null;
}

export async function byType(type: string, opts: { drafts?: boolean } = {}): Promise<Doc[]> {
  return (await rows("type = ?", [type])).map((r) => (opts.drafts ? r.draft ?? r.published : r.published)).filter((d): d is Doc => !!d);
}

/** Writes one version of a document (published unless `draft`), keeping the other version as it is. */
export async function put(doc: Doc, opts: { draft?: boolean } = {}) {
  const t = now();
  const d = { ...doc, _createdAt: doc._createdAt ?? t, _updatedAt: t };
  if (opts.draft) {
    await sql(
      "insert into docs (id, type, draft, created_at, updated_at) values (?, ?, ?, ?, ?) on conflict(id) do update set type = excluded.type, draft = excluded.draft, updated_at = excluded.updated_at",
      [d._id, d._type, JSON.stringify(d), d._createdAt, t],
    );
  } else {
    await sql(
      "insert into docs (id, type, data, created_at, updated_at, published_at) values (?, ?, ?, ?, ?, ?) on conflict(id) do update set type = excluded.type, data = excluded.data, updated_at = excluded.updated_at, published_at = excluded.published_at",
      [d._id, d._type, JSON.stringify(d), d._createdAt, t, t],
    );
  }
  return d;
}

/** Writes only if that version doesn't exist yet. */
export async function createIfMissing(doc: Doc, opts: { draft?: boolean } = {}) {
  const [r] = await rows("id = ?", [doc._id]);
  if (r && (opts.draft ? r.draft : r.published)) return false;
  await put(doc, opts);
  return true;
}

/** Read, change and write one version. Returns the new version, or null when it doesn't exist. */
export async function patch(id: string, fn: (d: Doc) => Doc | void, opts: { draft?: boolean } = {}) {
  const [r] = await rows("id = ?", [id]);
  const cur = r && (opts.draft ? r.draft : r.published);
  if (!cur) return null;
  const copy = structuredClone(cur);
  return put((fn(copy) as Doc | undefined) ?? copy, opts);
}

/** The draft = the current draft (or the published version) + `fn`'s changes. */
export async function editDraft(id: string, fn: (d: Doc) => Doc | void) {
  const [r] = await rows("id = ?", [id]);
  const base = r?.draft ?? r?.published;
  if (!base) return null;
  const copy = structuredClone(base);
  return put((fn(copy) as Doc | undefined) ?? copy, { draft: true });
}

/** The draft becomes the published version. */
export async function publish(id: string) {
  const [r] = await rows("id = ?", [id]);
  if (!r?.draft) return false;
  const t = now();
  await sql("update docs set data = ?, draft = null, updated_at = ?, published_at = ? where id = ?", [JSON.stringify({ ...r.draft, _updatedAt: t }), t, t, id]);
  return true;
}

export async function discardDraft(id: string) {
  await sql("update docs set draft = null, updated_at = ? where id = ?", [now(), id]);
  await sql("delete from docs where id = ? and data is null and draft is null", [id]);
}
export const removeDoc = (id: string) => sql("delete from docs where id = ?", [id]);
export const unpublish = (id: string) => sql("update docs set draft = coalesce(draft, data), data = null, updated_at = ? where id = ?", [now(), id]);

/* ---------- media (R2) ---------- */

export async function putObject(key: string, body: ArrayBuffer | Uint8Array, contentType: string) {
  const res = await fetch(`${API()}/o/${key}`, {
    method: "PUT",
    body: body as BodyInit,
    headers: { "x-kinetic-key": KEY(), "content-type": contentType, "user-agent": "kinetic-site/1" },
  });
  if (!res.ok) throw new Error(`put ${key}: ${res.status}`);
}

export async function getObject(key: string) {
  const res = await fetch(`${API()}/o/${key}`, { headers: { "x-kinetic-key": KEY(), "user-agent": "kinetic-site/1" }, cache: "no-store" });
  if (!res.ok) throw new Error(`get ${key}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** A URL the admin's browser can PUT one file to, straight into R2, for 15 minutes. */
export async function signedUpload(key: string) {
  const { createHmac } = await import("node:crypto");
  const exp = Math.floor(Date.now() / 1000) + 900;
  const sig = createHmac("sha256", KEY()).update(`${key}.${exp}`).digest("hex");
  // the browser goes there, so not the workers.dev address: some ISPs block it
  const base = (process.env.NEXT_PUBLIC_MEDIA_URL || API()).replace(/\/$/, "");
  return `${base}/up/${key}?exp=${exp}&sig=${sig}`;
}
