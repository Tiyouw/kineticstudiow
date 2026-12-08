import { NextResponse } from "next/server";
import { removeDoc, rows } from "@/cms/db";
import { afterPublish } from "@/cms/publish";
import { admin, bad, ID, isAdminType } from "@/cms/admin-api";

export const dynamic = "force-dynamic";

/** Deletes a document, published and draft (the admin asks "Yakin?" first). The site updates at once. */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { id } = (await req.json().catch(() => ({}))) as { id?: string };
    if (!id || !ID.test(id) || id.startsWith("secrets.")) return bad("Tidak valid.");
    const [r] = await rows("id = ?", [id]);
    if (!r) return NextResponse.json({ ok: true });
    if (!isAdminType(r.type) || r.type === "settings" || r.type.startsWith("copy_")) return bad("Dokumen ini tidak bisa dihapus.");
    await removeDoc(id);
    if (r.published) afterPublish([null]);
    return NextResponse.json({ ok: true });
  });
}
