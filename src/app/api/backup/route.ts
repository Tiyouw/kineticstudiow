import { gzipSync } from "node:zlib";
import { tx } from "@/cms/db";

export const maxDuration = 240;

// One D1 batch gives the schema and rows a common transaction boundary.
const tables = ["docs", "images", "users", "sessions", "login_fails"];

export async function POST(req: Request) {
  const secret = process.env.SCHEDULE_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response(null, { status: 401 });
  }
  if (process.env.VERCEL_ENV !== "production") return new Response(null, { status: 403 });

  try {
    const createdAt = new Date().toISOString();
    const [schema, ...data] = await tx([
      { sql: "SELECT type, name, sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' ORDER BY type = 'table' DESC" },
      ...tables.map((table) => ({ sql: `SELECT * FROM ${table}` })),
    ]);
    const names = (schema.results as { type: string; name: string }[]).filter((r) => r.type === "table").map((r) => r.name);
    if (names.length !== tables.length || !tables.every((t) => names.includes(t)) ||
        data.length !== tables.length || !data.every((r) => Array.isArray(r.results)) || !data[0].results.length) {
      throw new Error("Unexpected snapshot");
    }
    const rows = Object.fromEntries(tables.map((table, i) => [table, data[i].results]));
    const body = gzipSync(JSON.stringify({ version: 1, createdAt, schema: schema.results, rows }));
    const base = process.env.KINETIC_API_URL!.replace(/\/$/, "");
    const res = await fetch(`${base}/b/d1/nightly/kinetic-db-${createdAt}.json.gz`, {
      method: "PUT",
      redirect: "error",
      headers: { "x-kinetic-key": process.env.KINETIC_API_KEY!, "content-type": "application/gzip", "user-agent": "kinetic-site/1" },
      body: new Uint8Array(body),
    });
    if (!res.ok || (await res.json()).ok !== true) throw new Error("Upload failed");
    return new Response(null, { status: 204 });
  } catch {
    // Never log database contents, credentials or upstream error bodies.
    return new Response(null, { status: 502 });
  }
}
