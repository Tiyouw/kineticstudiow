/**
 * Content access. Everything editable comes from Sanity (the Studio at /studio);
 * pages only call these getters.
 */
import { cache } from "react";
import { groq } from "next-sanity";
import { sanityFetch } from "@/sanity/client";
import { mergeCopy } from "@/sanity/copy";
import { DICTS, type Copy, type CopyKey } from "@/i18n/dicts";
import type { Locale } from "@/lib/i18n";
import { DEFAULT_WA, mailHref, waHref, waText, type WaConfig, type WaData, type WaKind } from "@/lib/whatsapp";
import type { ClientMark, Post, Product, Project, Testimonial } from "./types";

export * from "./types";

/** Sanity image URL, resized and served as WebP/AVIF where the browser takes it. */
const IMG = (f: string) => `"${f}": select(defined(${f}.asset) => ${f}.asset->url + "?auto=format&fit=max&w=1400", null)`;
const GALLERY = `"gallery": coalesce(gallery[defined(asset)].asset->url + "?auto=format&fit=max&w=1400", [])`;

// No price field is ever read: the catalogue is a showcase, enquiries go to WhatsApp or email.
const PRODUCT = groq`{ no, "slug": slug.current, name, "description": { "en": coalesce(description.en, ""), "id": coalesce(description.id, "") }, "sold": coalesce(sold, false), ${IMG("image")}, "focus": image.hotspot{ x, y }, ${GALLERY}, "tone": coalesce(tone, ""), "isPlaceholder": coalesce(isPlaceholder, false) }`;

type Raw<T> = Omit<T, "gallery"> & { gallery: string[] };
const fixProduct = (p: Raw<Product>): Product => ({
  ...p,
  image: p.image ?? "/assets/badge-full.png",
  gallery: p.gallery.length ? p.gallery : [p.image ?? "/assets/badge-full.png"],
});

export const getProducts = cache(async (): Promise<Product[]> => {
  const rows = await sanityFetch<Raw<Product>[]>(groq`*[_type == "product" && defined(slug.current) && isPlaceholder != true && showOnSite != false] | order(no desc) ${PRODUCT}`);
  return rows.map(fixProduct);
});

export async function getProduct(slug: string): Promise<Product | null> {
  return (await getProducts()).find((p) => p.slug === slug) ?? null;
}

export const getProjects = cache(async (): Promise<Project[]> => {
  const rows = await sanityFetch<Raw<Project>[]>(
    groq`*[_type == "project" && real != false] | order(id asc) { id, "slug": slug.current, title, category, year, client, services, description, ${IMG("image")}, ${GALLERY}, "tone": coalesce(tone, ""), "real": coalesce(real, true) }`,
  );
  const l = (v: unknown) => ({ id: "", en: "", ...(v as object) });
  const taken = new Set<string>();
  return rows.map((p) => ({
    ...p,
    slug: uniqueSlug(p.slug || slugify(l(p.title).en || l(p.title).id) || `project-${p.id}`, p.id, taken),
    title: l(p.title), year: l(p.year), client: l(p.client), services: l(p.services), description: l(p.description),
    image: p.image ?? "/assets/badge-full.png",
    gallery: p.gallery.length ? p.gallery : [p.image ?? "/assets/badge-full.png"],
  }));
});

/** One project by its page address. */
export async function getProject(slug: string) {
  return (await getProjects()).find((p) => p.slug === slug) ?? null;
}

/** "Kinetic Brand Identity!" -> "kinetic-brand-identity" */
function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** Two projects can't share an address: a repeat gets its order number appended. */
function uniqueSlug(s: string, id: string, taken: Set<string>) {
  const out = taken.has(s) ? `${s}-${id}` : s;
  taken.add(out);
  return out;
}

const POST = groq`{
  "slug": slug.current, title, publishedAt, ${IMG("cover")}, ${GALLERY},
  "body": { "en": coalesce(body.en, []), "id": coalesce(body.id, []) },
  "caption": coalesce(caption, ""),
  "related": related->{ "kind": _type, "slug": slug.current, "name": select(_type == "product" => { "en": name, "id": name }, title), "image": image.asset->url + "?auto=format&fit=max&w=900" }
}`;

/** Journal posts, newest first. Posts dated in the future wait until their date (within the hourly refresh). */
export const getPosts = cache(async (): Promise<Post[]> => {
  const rows = await sanityFetch<(Omit<Post, "title"> & { title: Partial<L10nLike> | null })[]>(
    groq`*[_type == "post" && coalesce(kind, "article") == "article" && defined(slug.current) && defined(publishedAt) && publishedAt <= now()] | order(publishedAt desc) ${POST}`,
  );
  return rows.map((p) => {
    const en = p.title?.en ?? "";
    return { ...p, title: { en, id: p.title?.id || en }, cover: p.cover ?? "/assets/badge-full.png", related: p.related?.slug ? p.related : null };
  });
});

export async function getPost(slug: string): Promise<Post | null> {
  return (await getPosts()).find((p) => p.slug === slug) ?? null;
}

type L10nLike = { en: string; id: string };

/** The six marks scripts/seed-sanity.ts once put in the CMS (Burger Bros, Kopi Tua, Rusty Garage, slice haven,
 *  Fixie Jember, Toko Lama): made-up names, shown on the old site under "Placeholder logos". Any mark added in
 *  /studio, with or without a logo, shows; the strip appears again as soon as there is one. */
const SEED_MARKS = ["clientMark-1", "clientMark-2", "clientMark-3", "clientMark-4", "clientMark-5", "clientMark-6"];

export const getClientMarks = cache(async (): Promise<ClientMark[]> => {
  const rows = await sanityFetch<(ClientMark & { logo: string | null })[]>(
    groq`*[_type == "clientMark" && !(_id in $seed)] | order(order asc) { name, "variant": coalesce(variant, 1), "logo": logo.asset->url }`,
    { seed: SEED_MARKS },
  );
  return rows.map((m) => ({ ...m, logo: m.logo ?? undefined }));
});

export const getTestimonials = cache(async (): Promise<Testimonial[]> =>
  sanityFetch<Testimonial[]>(groq`*[_type == "testimonial" && isPlaceholder != true] | order(order asc) { quote, who, "isPlaceholder": coalesce(isPlaceholder, false) }`),
);

const getCopyDoc = cache(async (key: CopyKey) => sanityFetch<Record<string, unknown> | null>(groq`*[_id == $id][0]`, { id: `copy_${key}` }));

/** A page's texts: the dictionary in code, with whatever was edited in the Studio laid over it. */
export async function getCopy<K extends CopyKey>(key: K, locale: Locale): Promise<Copy<K>> {
  const doc = await getCopyDoc(key);
  return mergeCopy(DICTS[key][locale] as Copy<K>, doc, locale);
}

/** WhatsApp number and message templates. */
export const getWa = cache(async (): Promise<WaConfig> => {
  const s = await sanityFetch<{ waNumber?: string; templates?: Record<string, Record<string, string>> } | null>(groq`*[_id == "settings"][0]{ waNumber, templates }`);
  const templates = { ...DEFAULT_WA.templates };
  for (const k of Object.keys(templates) as (keyof typeof templates)[]) {
    templates[k] = { id: noPrice(s?.templates?.[k]?.id?.trim() || templates[k].id), en: noPrice(s?.templates?.[k]?.en?.trim() || templates[k].en) };
  }
  return { number: s?.waNumber?.trim() || DEFAULT_WA.number, templates };
});

/** Older message templates in the CMS still carry a "({price})" slot: the site shows no prices, so it goes. */
const noPrice = (t: string) => t.replace(/\s*\(\{price\}\)/g, "").replace(/\s*\{price\}/g, "");

/** WhatsApp links for server components: `const w = await getWaLinks(); w.href("order", locale, data)`. */
export async function getWaLinks() {
  const cfg = await getWa();
  return {
    cfg,
    href: (kind: WaKind, locale: Locale, data?: WaData) => waHref(kind, locale, data, cfg),
    text: (kind: WaKind, locale: Locale, data?: WaData) => waText(kind, locale, data, cfg),
    mail: (kind: WaKind, locale: Locale, data?: WaData) => mailHref(kind, locale, data, cfg),
  };
}
