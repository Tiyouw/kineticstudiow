import { NextResponse } from "next/server";
import { put, rows, sql } from "@/cms/db";
import { afterPublish } from "@/cms/publish";
import { admin, bad, ID } from "@/cms/admin-api";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // afterPublish may post to Threads

/** Publishes the drafts of the given ids: { ids }. Server-written fields (Threads results) are kept from the live version. */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { ids } = (await req.json().catch(() => ({}))) as { ids?: string[] };
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every((i) => ID.test(i) && !i.startsWith("secrets."))) return bad("Tidak ada yang diterbitkan.");
    const done = [];
    for (const id of ids) {
      const [r] = await rows("id = ?", [id]);
      if (!r?.draft) continue;
      const doc = { ...r.draft };
      if (r.published && "social" in r.published) doc.social = r.published.social;
      delete doc.stage; // Agenda stage only matters before publishing
      await put(doc);
      await sql("update docs set draft = null where id = ?", [id]);
      done.push(doc);
    }
    if (done.length) afterPublish(done);
    return NextResponse.json({ published: done.map((d) => d._id) });
  });
}
