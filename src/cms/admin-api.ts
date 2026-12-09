/** Helpers shared by the admin API routes (/api/admin/*). */
import { NextResponse } from "next/server";
import { requireAdmin, type Session } from "./auth";

/** Types the admin edits. Anything else (secrets.*, statistics, questionnaire) is never sent to the browser. */
export const ADMIN_TYPES = ["product", "project", "clientMark", "settings", "testimonial", "post", "agendaSettings", "order", "links"];
export const isAdminType = (t: string) => ADMIN_TYPES.includes(t) || /^copy_[a-z]+$/.test(t);
export const ID = /^[A-Za-z0-9_.-]{1,120}$/;

export const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });

/** Runs `fn` for a logged-in admin (with the CSRF check on writes); 401 otherwise, 500 with the message on errors. */
export async function admin(req: Request, fn: (s: Session) => Promise<Response>) {
  const s = await requireAdmin(req);
  if (!s) return bad("Sesi habis. Masuk lagi.", 401);
  try {
    return await fn(s);
  } catch (e) {
    console.error("admin", e);
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
