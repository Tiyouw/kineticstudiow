import { NextResponse } from "next/server";
import { discardDraft, put, rows, type Doc } from "@/cms/db";
import { admin, bad, ID, isAdminType } from "@/cms/admin-api";

export const dynamic = "force-dynamic";

/** Fields only the server writes (Threads results): an edit never brings an old copy of them back. */
const SERVER_FIELDS = ["social"];
const same = (a: unknown, b: unknown) => JSON.stringify(strip(a)) === JSON.stringify(strip(b));
const strip = (d: unknown) => {
  if (!d || typeof d !== "object") return d;
  const o = { ...(d as Record<string, unknown>) };
  for (const k of ["_createdAt", "_updatedAt", ...SERVER_FIELDS]) delete o[k];
  return o;
};

/**
 * Saves edits as drafts: { docs: [{ _id, _type, ...fields }] }. A draft that ends up equal to the published version
 * is dropped, so "belum terbit" only counts real changes. Nothing reaches the site until /api/admin/publish.
 */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { docs } = (await req.json().catch(() => ({}))) as { docs?: Doc[] };
    if (!Array.isArray(docs) || !docs.length || docs.length > 200) return bad("Tidak ada yang disimpan.");
    const out = [];
    for (const d of docs) {
      if (!d || !ID.test(String(d._id)) || String(d._id).startsWith("secrets.") || !isAdminType(String(d._type))) return bad(`Dokumen tidak valid: ${d?._id}`);
      const [cur] = await rows("id = ?", [d._id]);
      if (cur && cur.type !== d._type) return bad(`Jenis dokumen berbeda: ${d._id}`);
      if (cur?.published && same(cur.published, d)) {
        if (cur.draft) await discardDraft(d._id);
        out.push({ id: d._id, draft: null });
        continue;
      }
      const draft: Doc = { ...d, _createdAt: cur?.published?._createdAt ?? cur?.draft?._createdAt ?? d._createdAt };
      for (const k of SERVER_FIELDS) {
        if (cur?.published && k in cur.published) draft[k] = cur.published[k];
        else delete draft[k];
      }
      out.push({ id: d._id, draft: await put(draft, { draft: true }) });
    }
    return NextResponse.json({ saved: out });
  });
}
