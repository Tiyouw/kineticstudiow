import { type NextRequest, NextResponse } from "next/server";
import { login } from "@/cms/auth";

export const dynamic = "force-dynamic";

/** Email + password from the login form. Same-origin only. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return NextResponse.json({ message: "Permintaan ditolak." }, { status: 403 });
  const { email, password } = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  if (!email || !password) return NextResponse.json({ message: "Isi email dan password." }, { status: 400 });
  const r = await login(email, password);
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ message: r.error }, { status: 401 });
}
