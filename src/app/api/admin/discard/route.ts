import { NextResponse } from "next/server";
import { discardDraft } from "@/cms/db";
import { admin, bad, ID } from "@/cms/admin-api";

export const dynamic = "force-dynamic";

/** Drops the unpublished changes of one document (a never-published document disappears). */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { id } = (await req.json().catch(() => ({}))) as { id?: string };
    if (!id || !ID.test(id) || id.startsWith("secrets.")) return bad("Tidak valid.");
    await discardDraft(id);
    return NextResponse.json({ ok: true });
  });
}
