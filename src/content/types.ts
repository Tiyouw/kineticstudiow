import type { L10n } from "@/lib/i18n";

/** Shapes of the editable content. A CMS (planned) will return these same types. */

/** A text in both languages (loose: either may be empty). */
export type L10nLike = { en: string; id: string };

export type ArtTone = "" | "art-ink" | "art-red";

export interface Product {
  no: string; // "012"
  slug: string; // "burger-bros"
  name: string; // "BURGER BROS"
  /** Showcase only: the site never shows a price. Buyers ask on WhatsApp or by email. */
  description: L10n;
  sold: boolean;
  /** premade (sold once) or limited (a small run) */
  kind: "premade" | "limited";
  image: string; // /assets/...
  /** the image's focal point (Sanity hotspot, 0..1): the card crops around it */
  focus?: { x: number; y: number } | null;
  gallery: string[];
  tone: ArtTone;
  isPlaceholder: boolean;
}

export type WorkCategory = "mascot" | "brand" | "lettering" | "merch";

export interface Project {
  id: string; // "01"
  slug: string; // its page: /<lang>/work/<slug>
  title: L10n;
  category: WorkCategory;
  year: L10n;
  image: string;
  tone: ArtTone;
  real: boolean;
  client: L10n;
  services: L10n;
  description: L10n;
  gallery: string[];
}

export interface ClientMark {
  name: string;
  /** style variant from the design: mk-1 … mk-6 */
  variant: 1 | 2 | 3 | 4 | 5 | 6;
  /** a real logo image; replaces the lettered placeholder */
  logo?: string;
}

export interface Testimonial {
  quote: L10n;
  who: L10n;
  isPlaceholder: boolean;
}

/** A Journal post. Body is Portable Text; the Indonesian side may be empty (falls back to English). */
export interface Post {
  slug: string;
  title: L10n;
  publishedAt: string; // ISO date
  cover: string;
  gallery: string[];
  body: { en: PortableBlock[]; id: PortableBlock[] };
  caption: string;
  related: { kind: "product" | "project"; slug: string; name: L10n; image: string | null } | null;
}

/** Portable Text block, kept loose here so this file has no Sanity dependency. */
export type PortableBlock = { _type: string; _key: string; [k: string]: unknown };
