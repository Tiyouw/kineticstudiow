import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { createIfMissing, patch, rows } from "@/cms/db";
import { localePath, locales } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { pingIndexNow } from "@/lib/indexnow";
import { publishPending } from "@/lib/threads";
import { syncPromos } from "@/lib/promo";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const STATE = "secrets.schedule"; // private: when the last run happened

/**
 * Scheduled Journal posts: a post whose "Tanggal terbit" is in the future stays hidden until then. Every 15 minutes
 * (.github/workflows/schedule.yml; Vercel Hobby crons run only daily) this shows the posts that came due since the
 * last run, tells Bing, and sends them to the Threads accounts ticked on them.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.SCHEDULE_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const now = new Date().toISOString();
  const [state] = await rows("id = ?", [STATE]);
  const last = (state?.published?.lastRun as string | undefined) ?? new Date(Date.now() - 60 * 60_000).toISOString();
  const due = (await rows("type = 'post' and data is not null"))
    .map((r) => r.published!)
    .filter((d) => ((d.kind as string) ?? "article") === "article" && (d.slug as { current?: string })?.current && String(d.publishedAt ?? "") > last && String(d.publishedAt ?? "") <= now)
    .map((d) => (d.slug as { current: string }).current);
  if (due.length) {
    revalidateTag("cms");
    await pingIndexNow(due.flatMap((s) => locales.flatMap((l) => [SITE_URL + localePath(l, `/journal/${s}`), SITE_URL + localePath(l, "/journal")])));
  }
  await createIfMissing({ _id: STATE, _type: "scheduleState" });
  await patch(STATE, (d) => { d.lastRun = now; });
  await syncPromos().catch((e) => console.error("promo", e));
  const threads = await publishPending().catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
  return NextResponse.json({ due, threads });
}
