import Link from "next/link";
import { productHref, type Locale } from "@/lib/i18n";
import type { Product } from "@/content";
import type { CommonDict } from "@/i18n/common";

/**
 * Premade illustration as a ticket stub. The artwork fills the frame (cover), cropped around its focal point. `stampDelay` sets when the SOLD stamp slams in (CSS --sd).
 * Showcase only: no price, no order button. The ticket leads to the product page, which has the WhatsApp and email buttons.
 */
export default function Ticket({ p, locale, c, stampDelay }: { p: Product; locale: Locale; c: CommonDict; stampDelay?: string }) {
  const link = productHref(locale, p.slug);
  const t = c.product;
  return (
    <article className={"tk" + (p.sold ? " sold" : "")} id={`tk-${p.no}`} data-status={p.sold ? "sold" : "available"}>
      <div className="tk-band"><span>{p.kind === "limited" ? t.limited : t.premade}</span><span>{t.exclusive}</span></div>
      <Link className={`tk-art ${p.tone}`} href={link} aria-label={`${p.name}, ${t.seeDetails}`}>
        <img src={p.image} alt={`#${p.no} ${p.name}, ${t.premade}`} loading="lazy" style={p.focus ? { objectPosition: `${Math.round(p.focus.x * 100)}% ${Math.round(p.focus.y * 100)}%` } : undefined} />
        {p.sold ? <span className="stamp" style={stampDelay ? { ["--sd" as string]: stampDelay } : undefined}>{t.sold}</span> : null}
      </Link>
      <div className="tk-body">
        <span className="tk-no">#{p.no}</span>
        <h3 className="tk-name"><Link href={link}>{p.name}</Link></h3>
        <p className="tk-status">{p.sold ? t.sold : t.available}</p>
        <Link className={"btn tk-btn " + (p.sold ? "btn-line" : "btn-red")} href={link}>{t.details}</Link>
      </div>
      <div className="tk-stub"><span className="tk-admit">{t.admit}</span><span className="tk-seat">{t.seat}<b>{p.no}</b></span></div>
    </article>
  );
}
