/**
 * The /links page (Instagram bio): its buttons are one CMS document `links` ({ intro, items }), edited in the admin.
 * Until that document is published, the site uses these defaults (the footer's socials plus the main pages).
 * Shared by the site and the admin, so no server imports here.
 */
import { SOCIAL } from "./site";

export type LinkKind = "whatsapp" | "shop" | "work" | "custom" | "instagram" | "tiktok" | "threads" | "pinterest" | "behance" | "email" | "link";
export type L10nText = { en: string; id: string };
export type LinkItem = { _key: string; kind: LinkKind; label: L10nText; sub?: L10nText; url?: string; hidden?: boolean };
export type LinksDoc = { _id: "links"; _type: "links"; intro: L10nText; items: LinkItem[] };

/** Kinds whose address is fixed by the site (WhatsApp number and message, the pages, the contact email). */
export const FIXED_URL: LinkKind[] = ["whatsapp", "shop", "work", "custom", "email"];
/** Names shown in the admin for each kind. */
export const KIND_NAMES: Record<LinkKind, string> = {
  whatsapp: "WhatsApp (pesan otomatis)", shop: "Halaman Shop", work: "Halaman Work", custom: "Halaman Custom order",
  instagram: "Instagram", tiktok: "TikTok", threads: "Threads", pinterest: "Pinterest", behance: "Behance",
  email: "Email (alamat dari Kontak)", link: "Link lain",
};

const same = (s: string): L10nText => ({ en: s, id: s });

export const DEFAULT_LINKS: LinksDoc = {
  _id: "links",
  _type: "links",
  intro: {
    en: "Retro cartoon mascots and premade illustrations, hand-drawn in Jember, East Java.",
    id: "Maskot kartun retro dan ilustrasi premade, digambar tangan di Jember, Jawa Timur.",
  },
  items: [
    { _key: "whatsapp", kind: "whatsapp", label: { en: "Chat on WhatsApp", id: "Chat di WhatsApp" }, sub: { en: "Order or ask anything", id: "Order atau tanya apa saja" } },
    { _key: "shop", kind: "shop", label: { en: "Shop premade illustrations", id: "Belanja ilustrasi premade" }, sub: { en: "Each one is sold only once", id: "Tiap ilustrasi cuma dijual sekali" } },
    { _key: "work", kind: "work", label: { en: "See the work", id: "Lihat karya" }, sub: { en: "Mascots, branding, lettering, merch", id: "Maskot, branding, lettering, merch" } },
    { _key: "custom", kind: "custom", label: { en: "Order a custom mascot", id: "Pesan maskot custom" }, sub: { en: "Send your brief", id: "Kirim brief-mu" } },
    { _key: "instagram", kind: "instagram", label: same("Instagram"), sub: same("@kinetic.studiow"), url: SOCIAL.instagram },
    { _key: "tiktok", kind: "tiktok", label: same("TikTok"), sub: same("@kinetic.studiow"), url: SOCIAL.tiktok },
    { _key: "threads", kind: "threads", label: same("Threads"), sub: same("@kinetic.studiow"), url: SOCIAL.threads },
    { _key: "pinterest", kind: "pinterest", label: same("Pinterest"), sub: same("kineticstudiow"), url: SOCIAL.pinterest },
    { _key: "behance", kind: "behance", label: same("Behance"), sub: same("kineticstd"), url: SOCIAL.behance },
    { _key: "email", kind: "email", label: same("Email"), sub: { en: "", id: "" } },
  ],
};

/** Only http(s) addresses (and mailto) go on the page. */
export const safeUrl = (u: string | undefined) => (u && /^(https?:\/\/|mailto:)[^\s<>"]+$/i.test(u.trim()) ? u.trim() : "");
