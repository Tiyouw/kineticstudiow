/**
 * Content access. Everything editable comes from Kinetic's own CMS (the admin at /admin, data in D1 + R2);
 * pages only call these getters. Same filters and order as the old Sanity queries.
 */
import { cache } from "react";
import { docById, docsOf, isDraft, PREVIEW_DRAFTS } from "@/cms/read";
import { imageUrl, isImg } from "@/cms/image";
import { mergeCopy } from "@/cms/copy";
import type { Doc } from "@/cms/db";
import { DICTS, type Copy, type CopyKey } from "@/i18n/dicts";
import type { Locale } from "@/lib/i18n";
import { SOCIAL } from "@/lib/site";
import { DEFAULT_LINKS, safeUrl, type LinkKind, type LinksDoc } from "@/lib/links";
import { href as hrefOf } from "@/lib/i18n";
import { DEFAULT_WA, mailHref, waHref, waText, type WaConfig, type WaData, type WaKind } from "@/lib/whatsapp";
import type { ArtTone, ClientMark, L10nLike, Post, PortableBlock, Product, Project, Testimonial, WorkCategory } from "./types";

export * from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const FALLBACK = "/assets/badge-full.png";

/** Items imported from Instagram carry `unconfirmed: true` until Fatwa checks them in the admin. The live site leaves
 *  them out; previews (branch deployments, the admin's preview mode) show them, so they can be checked in place. */
const showUnconfirmed = async () => PREVIEW_DRAFTS || (await isDraft());
const l10n = (v: unknown): L10nLike => ({ id: "", en: "", ...((v as object) ?? {}) });
const slugOf = (d: Doc) => ((d.slug as { current?: string } | undefined)?.current ?? "") as string;
const gallery = (d: Doc) => ((d.gallery as unknown[]) ?? []).filter(isImg).map((g) => imageUrl(g)!);
/** Sanity's order(): strings by code point, missing values first. */
const asc = <T,>(get: (x: T) => unknown) => (a: T, b: T) => {
  const x = get(a), y = get(b);
  if (x === y) return 0;
  if (x === undefined || x === null) return -1;
  if (y === undefined || y === null) return 1;
  return x < y ? -1 : 1;
};
const desc = <T,>(get: (x: T) => unknown) => (a: T, b: T) => -asc(get)(a, b);
/** The order set in the admin (one `order-<type>` document listing ids, by dragging) first; items not in it
 *  after, in `fallback` order (the old number order). */
async function byOrder(type: string, fallback: (a: Doc, b: Doc) => number) {
  const ids = ((await docById(`order-${type}`))?.ids as string[] | undefined) ?? [];
  const at = new Map(ids.map((id, i) => [id, i]));
  return (a: Doc, b: Doc) => {
    const x = at.get(a._id) ?? Infinity, y = at.get(b._id) ?? Infinity;
    return x !== y ? (x < y ? -1 : 1) : fallback(a, b);
  };
}

// No price field is ever read: the catalogue is a showcase, enquiries go to WhatsApp or email.
function toProduct(d: Doc): Product {
  const image = imageUrl(d.image);
  const g = gallery(d);
  const hs = (d.image as Any)?.hotspot;
  return {
    no: String(d.no ?? ""),
    slug: slugOf(d),
    name: String(d.name ?? ""),
    description: { en: (d.description as Any)?.en ?? "", id: (d.description as Any)?.id ?? "" },
    sold: !!d.sold,
    kind: d.kind === "limited" ? "limited" : "premade",
    image: image ?? FALLBACK,
    focus: hs && typeof hs.x === "number" ? { x: hs.x, y: hs.y } : null,
    gallery: g.length ? g : [image ?? FALLBACK],
    tone: ((d.tone as string) ?? "") as ArtTone,
    isPlaceholder: !!d.isPlaceholder,
  };
}

export const getProducts = cache(async (): Promise<Product[]> => {
  const order = await byOrder("product", desc((d) => d.no));
  return (await docsOf("product"))
    .filter((d) => slugOf(d) && d.isPlaceholder !== true && d.showOnSite !== false)
    .sort(order)
    .map(toProduct);
});

export async function getProduct(slug: string): Promise<Product | null> {
  return (await getProducts()).find((p) => p.slug === slug) ?? null;
}

export const getProjects = cache(async (): Promise<Project[]> => {
  const all = await showUnconfirmed();
  const docs = (await docsOf("project"))
    .filter((d) => d.real !== false && d.showOnSite !== false && (all || d.unconfirmed !== true))
    .sort(await byOrder("project", asc((d) => d.id)));
  const taken = new Set<string>();
  return docs.map((d) => {
    const image = imageUrl(d.image);
    const g = gallery(d);
    const title = l10n(d.title);
    const id = String(d.id ?? "");
    return {
      id,
      slug: uniqueSlug(slugOf(d) || slugify(title.en || title.id) || `project-${id}`, id, taken),
      title, year: l10n(d.year), client: l10n(d.client), services: l10n(d.services), description: l10n(d.description),
      category: d.category as WorkCategory,
      image: image ?? FALLBACK,
      gallery: g.length ? g : [image ?? FALLBACK],
      tone: ((d.tone as string) ?? "") as ArtTone,
      real: d.real !== false,
    };
  });
});

/** One project by its page address. */
export async function getProject(slug: string) {
  return (await getProjects()).find((p) => p.slug === slug) ?? null;
}

/** "Kinetic Brand Identity!" -> "kinetic-brand-identity" */
export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** Two projects can't share an address: a repeat gets its order number appended. */
function uniqueSlug(s: string, id: string, taken: Set<string>) {
  const out = taken.has(s) ? `${s}-${id}` : s;
  taken.add(out);
  return out;
}

async function related(ref: unknown): Promise<Post["related"]> {
  const id = (ref as { _ref?: string } | undefined)?._ref;
  if (!id) return null;
  const d = await docById(id);
  if (!d || !slugOf(d)) return null;
  const kind = d._type === "product" ? "product" : "project";
  return { kind, slug: slugOf(d), name: kind === "product" ? { en: String(d.name ?? ""), id: String(d.name ?? "") } : l10n(d.title), image: imageUrl(d.image, 900) };
}

/** Journal posts, newest first. Posts dated in the future wait until their date (within the hourly refresh). */
export const getPosts = cache(async (): Promise<Post[]> => {
  const now = new Date().toISOString();
  const docs = (await docsOf("post"))
    .filter((d) => ((d.kind as string) ?? "article") === "article" && slugOf(d) && d.publishedAt && String(d.publishedAt) <= now)
    .sort(desc((d) => d.publishedAt));
  return Promise.all(
    docs.map(async (d) => {
      const t = (d.title as Partial<L10nLike> | null) ?? {};
      const en = t.en ?? "";
      const body = (d.body as Any) ?? {};
      return {
        slug: slugOf(d),
        title: { en, id: t.id || en },
        publishedAt: String(d.publishedAt),
        cover: imageUrl(d.cover) ?? FALLBACK,
        gallery: gallery(d),
        body: { en: (body.en ?? []) as PortableBlock[], id: (body.id ?? []) as PortableBlock[] },
        caption: String(d.caption ?? ""),
        related: await related(d.related),
      };
    }),
  );
});

export async function getPost(slug: string): Promise<Post | null> {
  return (await getPosts()).find((p) => p.slug === slug) ?? null;
}

/** The six marks scripts/seed-sanity.ts once put in the CMS (Burger Bros, Kopi Tua, Rusty Garage, slice haven,
 *  Fixie Jember, Toko Lama): made-up names, shown on the old site under "Placeholder logos". Any other mark shows;
 *  marks from Instagram show once Fatwa has confirmed them (or on previews, where drafts show). */
const SEED_MARKS = ["clientMark-1", "clientMark-2", "clientMark-3", "clientMark-4", "clientMark-5", "clientMark-6"];

export const getClientMarks = cache(async (): Promise<ClientMark[]> => {
  const all = await showUnconfirmed();
  return (await docsOf("clientMark"))
    .filter((d) => !SEED_MARKS.includes(d._id) && (all || d.unconfirmed !== true))
    .sort(await byOrder("clientMark", asc((d) => d.order)))
    .map((d) => ({ name: String(d.name ?? ""), variant: (Number(d.variant) || 1) as ClientMark["variant"], logo: imageUrl(d.logo, 480) ?? undefined }));
});

export const getTestimonials = cache(async (): Promise<Testimonial[]> =>
  (await docsOf("testimonial"))
    .filter((d) => d.isPlaceholder !== true)
    .sort(asc((d) => d.order))
    .map((d) => ({ quote: l10n(d.quote), who: l10n(d.who), isPlaceholder: !!d.isPlaceholder })),
);

/** A page's texts: the dictionary in code, with whatever was edited in the admin laid over it. */
export async function getCopy<K extends CopyKey>(key: K, locale: Locale): Promise<Copy<K>> {
  const doc = await docById(`copy_${key}`);
  return mergeCopy(DICTS[key][locale] as Copy<K>, doc as Record<string, unknown> | null, locale);
}

/** WhatsApp number and message templates. */
export const getWa = cache(async (): Promise<WaConfig> => {
  const s = (await docById("settings")) as { waNumber?: string; email?: string; templates?: Record<string, Record<string, string>> } | null;
  const templates = { ...DEFAULT_WA.templates };
  for (const k of Object.keys(templates) as (keyof typeof templates)[]) {
    templates[k] = { id: noPrice(s?.templates?.[k]?.id?.trim() || templates[k].id), en: noPrice(s?.templates?.[k]?.en?.trim() || templates[k].en) };
  }
  const email = s?.email?.trim();
  return { number: s?.waNumber?.trim() || DEFAULT_WA.number, templates, ...(email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? { email } : {}) };
});

/** Older message templates still carry a "({price})" slot: the site shows no prices, so it goes. */
const noPrice = (t: string) => t.replace(/\s*\(\{price\}\)/g, "").replace(/\s*\{price\}/g, "");

/** WhatsApp links for server components: `const w = await getWaLinks(); w.href("order", locale, data)`. */
export async function getWaLinks() {
  const cfg = await getWa();
  return {
    cfg,
    email: cfg.email || SOCIAL.email,
    href: (kind: WaKind, locale: Locale, data?: WaData) => waHref(kind, locale, data, cfg),
    text: (kind: WaKind, locale: Locale, data?: WaData) => waText(kind, locale, data, cfg),
    mail: (kind: WaKind, locale: Locale, data?: WaData) => mailHref(kind, locale, data, cfg),
  };
}

/** The /links page: the published `links` document (or the defaults), each button resolved for `locale`. */
export async function getLinks(locale: Locale) {
  const doc = (await docById("links")) as Partial<LinksDoc> | null;
  const items = Array.isArray(doc?.items) && doc.items.length ? doc.items : DEFAULT_LINKS.items;
  const intro = (doc?.intro?.[locale] || DEFAULT_LINKS.intro[locale]).trim();
  const w = await getWaLinks();
  const out: { key: string; kind: LinkKind; label: string; sub: string; href: string; external: boolean }[] = [];
  for (const it of items) {
    if (!it || it.hidden) continue;
    const label = (it.label?.[locale] || it.label?.en || it.label?.id || "").trim();
    if (!label) continue;
    let href = "", external = true;
    let sub = (it.sub?.[locale] || it.sub?.en || "").trim();
    if (it.kind === "whatsapp") href = w.href("general", locale);
    else if (it.kind === "shop" || it.kind === "work" || it.kind === "custom") { href = hrefOf(locale, it.kind); external = false; }
    else if (it.kind === "email") { href = `mailto:${w.email}`; sub ||= w.email; external = false; }
    else href = safeUrl(it.url);
    if (href) out.push({ key: it._key || `${it.kind}-${out.length}`, kind: it.kind, label, sub, href, external });
  }
  return { intro, items: out };
}
