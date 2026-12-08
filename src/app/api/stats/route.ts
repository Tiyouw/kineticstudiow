import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/cms/auth";
import { clickStats, visitorStats } from "@/lib/stats";
import { accountStats, isConfigured } from "@/lib/threads";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const cache = new Map<number, { at: number; data: unknown }>();

/** Numbers for the admin's Statistik page (admin session only). */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin(req))) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const d = Number(req.nextUrl.searchParams.get("days"));
  const days = d === 30 || d === 90 ? d : 7;
  const hit = cache.get(days);
  if (hit && Date.now() - hit.at < 5 * 60_000) return NextResponse.json(hit.data, { headers: { "Cache-Control": "no-store" } });

  const [clicks, visitors, accounts] = await Promise.all([
    clickStats(days),
    visitorStats(days).catch((e) => ({ connected: false as const, reason: e instanceof Error ? e.message : String(e) })),
    isConfigured() ? accountStats(days).catch(() => []) : Promise.resolve([]),
  ]);
  const data = { days, generatedAt: new Date().toISOString(), clicks, visitors, threads: { accounts } };
  cache.set(days, { at: Date.now(), data });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
