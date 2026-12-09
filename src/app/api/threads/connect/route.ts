import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/cms/auth";
import { authorizeUrl, isConfigured } from "@/lib/threads";

export const dynamic = "force-dynamic";

/** "Sambungkan Threads" in the admin: off to Threads to approve the app (admin session only). */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (!isConfigured()) return NextResponse.redirect(new URL(`/admin/threads?error=${encodeURIComponent("Aplikasi Threads belum dikonfigurasi (App Secret belum dipasang).")}`, req.url));
  return NextResponse.redirect(authorizeUrl());
}
