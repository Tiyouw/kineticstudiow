import { NextResponse } from "next/server";
import { unpublish } from "@/cms/db";
import { afterPublish } from "@/cms/publish";
import { admin, bad, ID } from "@/cms/admin-api";

export const dynamic = "force-dynamic";

/** Takes a document off the site; it stays as a draft. */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { id } = (await req.json().catch(() => ({}))) as { id?: string };
    if (!id || !ID.test(id) || id.startsWith("secrets.") || id === "settings" || id.startsWith("copy_")) return bad("Tidak valid.");
    await unpublish(id);
    afterPublish([null]);
    return NextResponse.json({ ok: true });
  });
}
