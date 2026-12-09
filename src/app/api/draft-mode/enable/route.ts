import { draftMode } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/cms/auth";

/** "Pratinjau" in the admin: the site with drafts laid over it, for the logged-in admin only. */
export async function GET(req: NextRequest) {
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  (await draftMode()).enable();
  const to = req.nextUrl.searchParams.get("to") ?? "/";
  return NextResponse.redirect(new URL(to.startsWith("/") && !to.startsWith("//") ? to : "/", req.url));
}
