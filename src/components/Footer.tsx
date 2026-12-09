import Link from "next/link";
import { getPosts, getWaLinks } from "@/content";
import { href, localePath, type Locale, type PageKey } from "@/lib/i18n";
import type { CommonDict } from "@/i18n/common";
import LangSwitch from "./LangSwitch";
import TiyoouwCredit from "./TiyoouwCredit";
import { BehanceIcon, InstagramIcon, TiktokIcon, ThreadsIcon, PinterestIcon, MailIcon, WaIcon } from "./Icons";
import { img } from "@/lib/img";

const PAGES: PageKey[] = ["home", "work", "shop", "custom", "about"];

export default async function Footer({ locale, c, current }: { locale: Locale; c: CommonDict; current?: PageKey | "links" }) {
  const [w, posts] = await Promise.all([getWaLinks(), getPosts()]);
  const f = c.footer;
  return (
    <footer id="footer">
      <div id="footer-grid">
        <div id="footer-brand">
          <img className="only-d" {...img("/assets/badge-full.png", "180px")} alt={f.badgeAlt} loading="lazy" />
          <img className="only-m" {...img("/assets/mascot-head-circle.png", "60px")} alt="Kinetic Studiow" loading="lazy" />
          <p className="only-d">{f.blurb}</p>
        </div>
        <div id="footer-say">
          <p className="eyebrow only-d">{f.sayHello}</p>
          <ul className="f-links">
            <li><a href="https://instagram.com/kinetic.studiow" target="_blank" rel="noopener"><InstagramIcon /> Instagram<span>@kinetic.studiow</span></a></li>
            <li><a href="https://www.tiktok.com/@kinetic.studiow" target="_blank" rel="noopener"><TiktokIcon /> TikTok<span>@kinetic.studiow</span></a></li>
            <li><a href="https://www.threads.com/@kinetic.studiow" target="_blank" rel="noopener"><ThreadsIcon /> Threads<span>@kinetic.studiow</span></a></li>
            <li><a href="https://www.pinterest.com/kineticstudiow/" target="_blank" rel="noopener"><PinterestIcon /> Pinterest<span>kineticstudiow</span></a></li>
            <li><a href="https://behance.net/kineticstd" target="_blank" rel="noopener"><BehanceIcon /> Behance<span>kineticstd</span></a></li>
            <li><a href={`mailto:${w.email}`}><MailIcon /> {f.email}<span>{w.email}</span></a></li>
            <li><a href={w.href("general", locale)} target="_blank" rel="noopener"><WaIcon /> WhatsApp<span>{f.chatToOrder}</span></a></li>
          </ul>
        </div>
        <div id="footer-site">
          <p className="eyebrow only-d">{f.theSite}</p>
          <ul id="footer-pages">
            {PAGES.map((k) => (
              <li key={k}><Link href={href(locale, k)} aria-current={current === k ? "page" : undefined}>{c.nav[k]}</Link></li>
            ))}
            {/* the Journal joins the list once it has a post */}
            <li><Link href={localePath(locale, "/faq")}>FAQ</Link></li>
            {posts.length ? <li><Link href={localePath(locale, "/journal")}>{f.journal}</Link></li> : null}
            <li><Link href={localePath(locale, "/links")} aria-current={current === "links" ? "page" : undefined}>Links</Link></li>
          </ul>
          <div className="f-lang"><LangSwitch locale={locale} label={c.language} id="footer-lang" /></div>
        </div>
      </div>
      <div id="footer-bottom">
        <p>
          {f.copyright} · {f.websiteBy}{" "}
          <TiyoouwCredit className="f-tiyo"><span>tiyoouw.com</span></TiyoouwCredit>
        </p>
        <p className="label" style={{ fontSize: 11 }}>{f.place} · <Link className="f-privacy" href={localePath(locale, "/privacy")}>{f.privacy}</Link></p>
      </div>
    </footer>
  );
}
