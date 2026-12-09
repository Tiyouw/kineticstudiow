import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/cms/auth";
import { resend, takeDown } from "@/lib/threads";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // sending again waits for Threads to process the images

/** "Kirim ulang" / "Hapus dari Threads" on a Journal post (admin session only). */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin(req))) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const r = (await req.json().catch(() => ({}))) as { action?: string; post?: string; account?: string };
  if (!r.post || !/^[\w.-]{1,128}$/.test(r.post) || !r.account || !/^\d{5,30}$/.test(r.account)) {
    return NextResponse.json({ message: "Bad request" }, { status: 400 });
  }
  const ref = { postId: r.post, account: r.account };
  try {
    if (r.action === "takedown") await takeDown(ref);
    else if (r.action === "resend") await resend(ref);
    else return NextResponse.json({ message: "Bad request" }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
