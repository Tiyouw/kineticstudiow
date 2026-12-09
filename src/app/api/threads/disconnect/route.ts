import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/cms/auth";
import { forget } from "@/lib/threads";

export const dynamic = "force-dynamic";

/** "Putuskan" in the admin's Threads page: drop that account's stored token (admin session only). */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin(req))) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { account } = (await req.json().catch(() => ({}))) as { account?: string };
  if (!account || !/^\d{5,30}$/.test(account)) return NextResponse.json({ message: "Bad request" }, { status: 400 });
  await forget(account);
  return NextResponse.json({ ok: true });
}
