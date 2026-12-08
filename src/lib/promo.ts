/**
 * Promo posts for new premade illustrations: when one is published, a "Post Threads saja" draft is made for it
 * (photo, name, shop link; no price), marked Siap in the Agenda so Fatwa only has to schedule or queue it.
 * When it sells, its unsent promo draft is removed (a scheduled one is skipped by publishPending).
 */
import { createIfMissing, discardDraft, isConfigured, patch, rows, type Doc } from "@/cms/db";
import { SITE_URL } from "./site";

/** Only illustrations added from now on get a promo; the existing catalogue doesn't flood the Agenda. */
const SINCE = "2026-11-08T00:00:00Z";
/** Private list of illustrations that already got a promo, so deleting a promo doesn't bring it back. */
const DONE = "secrets.promoDone";

type P = { _id: string; no?: string; name?: string; slug?: string; image?: unknown; sold?: boolean };

export function promoCaption(p: P) {
  return [
    `New premade illustration: #${p.no ?? ""} ${p.name ?? ""}`.trim(),
    "One of a kind, sold to one brand only. Ask about it on WhatsApp or by email.",
    "Make it yours, name and colours adjusted for your brand.",
  ].join("\n");
}

export async function syncPromos() {
  if (!isConfigured()) return { skipped: "no store" };
  const [done] = await rows("id = ?", [DONE]);
  const doneIds = new Set(((done?.published?.ids as string[]) ?? []));
  const fresh: P[] = (await rows("type = 'product' and data is not null"))
    .map((r) => r.published as Doc)
    .filter((d) => String(d._createdAt ?? "") > SINCE && d.sold !== true && d.showOnSite !== false && (d.slug as { current?: string })?.current && !doneIds.has(d._id))
    .map((d) => ({ _id: d._id, no: d.no as string, name: d.name as string, slug: (d.slug as { current: string }).current, image: d.image }));
  // Fatwa's choice: promos go to the Kinetic account only (the account is ticked in advance, nothing is sent until it's scheduled)
  const accounts = (await rows("type = 'threadsAuth' and id like 'secrets.threads.%' and data is not null"))
    .map((r) => r.published as Doc)
    .filter((a) => a.token && /^kinetic/.test(String(a.username ?? "").toLowerCase()))
    .map((a) => String(a.userId));
  for (const p of fresh) {
    await createIfMissing(
      {
        _id: `promo-${p._id}`, _type: "post", kind: "short", stage: "ready",
        title: { en: `Promo #${p.no ?? ""} ${p.name ?? ""}`.trim() },
        caption: promoCaption(p),
        link: `${SITE_URL}/shop/${p.slug}`,
        ...(p.image ? { cover: p.image } : {}),
        promoFor: { _type: "reference", _ref: p._id, _weak: true },
        ...(accounts.length ? { threadsAccounts: accounts } : {}),
      },
      { draft: true },
    );
    await createIfMissing({ _id: DONE, _type: "promoDone", ids: [] });
    await patch(DONE, (d) => { d.ids = [...((d.ids as string[]) ?? []), p._id]; });
  }
  // sold illustrations: drop promo drafts that were never published
  const sold = new Set((await rows("type = 'product' and data is not null and json_extract(data, '$.sold') = 1")).map((r) => r.id));
  const stale = (await rows("type = 'post' and id like 'promo-%' and draft is not null and data is null"))
    .filter((r) => sold.has(String((r.draft?.promoFor as { _ref?: string } | undefined)?._ref ?? "")))
    .map((r) => r.id);
  for (const id of stale) await discardDraft(id).catch(() => {});
  return { created: fresh.length, removed: stale.length };
}
