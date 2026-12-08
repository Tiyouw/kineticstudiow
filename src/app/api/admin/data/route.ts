import { NextResponse } from "next/server";
import { rows } from "@/cms/db";
import { admin } from "@/cms/admin-api";
import { getAccounts, isConfigured } from "@/lib/threads";

export const dynamic = "force-dynamic";

/** Everything the admin shows: every editable document with its published and draft versions, and the Threads accounts (never their tokens). */
export async function GET(req: Request) {
  return admin(req, async () => {
    const docs = await rows("(type in ('product', 'project', 'clientMark', 'settings', 'testimonial', 'post', 'agendaSettings', 'order') or substr(type, 1, 5) = 'copy_') and id not like 'secrets.%'");
    const accounts = isConfigured() ? (await getAccounts().catch(() => [])).map((a) => ({ id: a.userId, username: a.username ?? null, connected: !!a.token, expiresAt: a.token ? a.expiresAt ?? null : null, lastError: a.lastError ?? null })) : [];
    return NextResponse.json({ docs, threads: { configured: isConfigured(), accounts } }, { headers: { "Cache-Control": "no-store" } });
  });
}
