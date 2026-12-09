import "@/styles/pages/links.css";
import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL, alternates } from "@/lib/site";
import { localePath, type Locale } from "@/lib/i18n";
import type { LinkKind } from "@/lib/links";
import { getCopy, getLinks } from "@/content";
import { img } from "@/lib/img";
import Footer from "@/components/Footer";
import LangSwitch from "@/components/LangSwitch";
import CreditPill from "@/components/CreditPill";
import { ArrowIcon, BehanceIcon, InstagramIcon, MailIcon, PinterestIcon, ThreadsIcon, TiktokIcon, WaIcon } from "@/components/Icons";

type Props = { params: Promise<{ lang: Locale }> };

const T = {
  en: { title: "Links", meta: "Kinetic Studiow: WhatsApp, premade illustrations, work, custom mascots and socials in one place.", aria: "Kinetic Studiow links", newTab: "opens in a new tab" },
  id: { title: "Links", meta: "Kinetic Studiow: WhatsApp, ilustrasi premade, karya, maskot custom, dan media sosial dalam satu halaman.", aria: "Link Kinetic Studiow", newTab: "buka di tab baru" },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = T[lang];
  const title = `${t.title} · Kinetic Studiow`;
  return {
    title: t.title,
    description: t.meta,
    alternates: alternates(lang, "/links"),
    // a page-level openGraph replaces the layout's, so it carries the shared fields and the [lang] OG image too
    openGraph: {
      type: "website", siteName: "Kinetic Studiow", locale: lang === "id" ? "id_ID" : "en_US",
      title, description: t.meta, url: SITE_URL + localePath(lang, "/links"),
      images: [{ url: `${SITE_URL}/${lang}/opengraph-image`, width: 1200, height: 630, alt: "Kinetic Studiow" }],
    },
    twitter: { card: "summary_large_image", title, description: t.meta, images: [`${SITE_URL}/${lang}/opengraph-image`] },
  };
}

const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const ICON: Record<LinkKind, React.ReactNode> = {
  whatsapp: <WaIcon />,
  shop: <Svg><path d="M3 9h18l-2 11H5L3 9Z" /><path d="M8 9V6a4 4 0 0 1 8 0v3" /></Svg>,
  work: <Svg><rect x="3" y="4" width="18" height="16" rx="1" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></Svg>,
  custom: <Svg><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Svg>,
  instagram: <InstagramIcon />, tiktok: <TiktokIcon />, threads: <ThreadsIcon />, pinterest: <PinterestIcon />, behance: <BehanceIcon />,
  email: <MailIcon />,
  link: <Svg><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></Svg>,
};

const d = (s: string) => ({ ["--d" as string]: s });

export default async function LinksPage({ params }: Props) {
  const { lang: locale } = await params;
  const t = T[locale];
  const [c, { intro, items }] = await Promise.all([getCopy("common", locale), getLinks(locale)]);
  return (
    <>
      <main id="links">
        <div className="lk-wrap">
          <header className="lk-head">
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized brand PNG like the rest of the site */}
            <span className="lk-face hx" style={d(".55s")}><img data-wiggle="wave" data-wiggle-load="" {...img("/assets/mascot-head-circle.png", "112px")} alt="Kinetic Studiow" width={112} height={112} fetchPriority="high" /></span>
            <h1 className="disp rough hx" style={d(".62s")}>Kinetic Studiow</h1>
            <p className="lk-handle hx" style={d(".66s")}>@kinetic.studiow</p>
            {intro ? <p className="lk-intro hx" style={d(".7s")}>{intro}</p> : null}
          </header>
          <nav aria-label={t.aria}>
            <ul className="lk-list">
              {items.map((it, i) => {
                const inner = (
                  <>
                    <span className="lk-ic">{ICON[it.kind] ?? ICON.link}</span>
                    <span className="lk-txt"><b>{it.label}</b>{it.sub ? <small>{it.sub}</small> : null}</span>
                    <span className="lk-go"><ArrowIcon /></span>
                    {it.external ? <span className="sr-only"> ({t.newTab})</span> : null}
                  </>
                );
                const cls = `lk-btn${it.kind === "whatsapp" ? " lk-wa" : ""}`;
                return (
                  <li key={it.key} className="hx" style={d(`${(0.74 + i * 0.04).toFixed(2)}s`)}>
                    {it.external
                      ? <a className={cls} href={it.href} target="_blank" rel="noopener" data-track={it.kind === "whatsapp" ? "links" : undefined}>{inner}</a>
                      : it.href.startsWith("mailto:")
                        ? <a className={cls} href={it.href}>{inner}</a>
                        : <Link className={cls} href={it.href}>{inner}</Link>}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="lk-lang"><LangSwitch locale={locale} label={c.language} id="links-lang" /></div>
        </div>
      </main>
      <Footer locale={locale} c={c} current="links" />
      <CreditPill by={c.footer.websiteBy} />
    </>
  );
}
