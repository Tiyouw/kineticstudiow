import { type NextRequest, NextResponse } from "next/server";
import { login } from "@/cms/auth";

export const dynamic = "force-dynamic";

/** The password from the login form (one admin, no email). Same-origin only. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return NextResponse.json({ message: "Permintaan ditolak." }, { status: 403 });
  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  if (typeof password !== "string" || !password || password.length > 200) return NextResponse.json({ message: "Isi password." }, { status: 400 });
  const r = await login(password);
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ message: r.error }, { status: 401 });
}
