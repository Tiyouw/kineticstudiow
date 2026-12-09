/**
 * What happens when something is published in the admin (it replaces the Sanity webhook on /api/revalidate):
 * the site's cache is dropped at once (the "cms" tag), then, after the response, Bing hears of the changed pages
 * (IndexNow), new illustrations get their Threads promo draft and Journal posts ticked for Threads go out.
 */
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { localePath, locales } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { pingIndexNow } from "@/lib/indexnow";
import { publishPending } from "@/lib/threads";
import { syncPromos } from "@/lib/promo";
import type { Doc } from "./db";

export function afterPublish(docs: (Doc | null)[]) {
  revalidateTag("cms");
  after(async () => {
    const urls = new Set<string>();
    let everything = false;
    for (const d of docs) {
      const slug = (d?.slug as { current?: string } | undefined)?.current;
      if (d?._type === "product" && slug) locales.forEach((l) => [localePath(l, `/shop/${slug}`), localePath(l, "/shop"), localePath(l)].forEach((u) => urls.add(SITE_URL + u)));
      else if (d?._type === "post" && slug) locales.forEach((l) => [localePath(l, `/journal/${slug}`), localePath(l, "/journal")].forEach((u) => urls.add(SITE_URL + u)));
      else if (d?._type === "project" && slug) locales.forEach((l) => [localePath(l, `/work/${slug}`), localePath(l, "/work")].forEach((u) => urls.add(SITE_URL + u)));
      else everything = true;
    }
    if (everything) {
      const { default: sitemap } = await import("@/app/sitemap");
      (await sitemap()).forEach((e) => urls.add(e.url));
    }
    await pingIndexNow([...urls]).catch((e) => console.error("indexnow", e));
    await syncPromos().catch((e) => console.error("promo", e));
    await publishPending().catch((e) => console.error("Threads", e));
  });
}
