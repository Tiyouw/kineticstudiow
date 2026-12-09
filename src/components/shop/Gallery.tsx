"use client";
/* eslint-disable @next/next/no-img-element -- assets are pre-sized; plain <img> per the site brief */

import { useEffect, useRef, useState } from "react";
import type { ArtTone } from "@/content";
import type { Locale } from "@/lib/i18n";
import { img } from "@/lib/img";
import { Arrow, Lightbox, T, reduced } from "@/components/work/Gallery";
import "@/styles/gallery.css";

export interface View { src: string; tone: ArtTone; alt: string; aria: string }

/**
 * Product gallery: the views slide (arrows, keyboard, touch swipe, image-only thumbnails);
 * a click opens the zoomable lightbox shared with the work pages.
 */
export default function Gallery({ views, no, ph, aria, stamp, locale }: {
  views: View[]; no: string; ph?: string; aria: string; stamp?: string; locale: Locale;
}) {
  const t = T[locale] ?? T.en;
  const [v, setV] = useState(0);
  const [box, setBox] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const n = views.length;

  const go = (i: number, smooth = true) => {
    const el = track.current;
    const k = Math.max(0, Math.min(n - 1, i));
    el?.scrollTo({ left: k * el.clientWidth, behavior: smooth && !reduced() ? "smooth" : "auto" });
    setV(k);
  };
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const k = Math.round(el.scrollLeft / el.clientWidth);
    if (k !== v) setV(k);
  };
  useEffect(() => {
    const onResize = () => { const el = track.current; if (el) el.scrollTo({ left: v * el.clientWidth }); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [v]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(v - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(v + 1); }
  };

  return (
    <div id="gallery" className="hx" style={{ ["--d" as string]: ".55s" }} role="region" aria-roledescription="carousel" aria-label={aria} onKeyDown={onKey}>
      <div id="pm">
        <div className="pm-track" ref={track} onScroll={onScroll} tabIndex={-1}>
          {views.map((x, i) => (
            <div key={i} className={`pm-layer ${x.tone}`} role="group" aria-roledescription="slide" aria-label={t.of(i + 1, n)} aria-hidden={i !== v}>
              <button type="button" className="pm-zoom" tabIndex={i === v ? 0 : -1} aria-label={`${t.zoom}: ${x.alt}`}
                onClick={(e) => { opener.current = e.currentTarget; setBox(i); }}>
                <img {...img(x.src, "(min-width: 1024px) 440px, 70vw")} alt={x.alt} draggable={false} fetchPriority={i === 0 ? "high" : undefined} loading={i === 0 ? undefined : "lazy"} />
              </button>
            </div>
          ))}
        </div>
        <span id="pm-tag">#{no}</span>
        {ph ? <span className="tk-ph">{ph}</span> : null}
        {stamp ? <span className="stamp" style={{ ["--sd" as string]: "1.1s" }}>{stamp}</span> : null}
        {n > 1 ? (
          <>
            <button type="button" className="gal-arrow gal-prev" aria-label={t.prev} disabled={v === 0} onClick={() => go(v - 1)}><Arrow dir="l" /></button>
            <button type="button" className="gal-arrow gal-next" aria-label={t.next} disabled={v === n - 1} onClick={() => go(v + 1)}><Arrow dir="r" /></button>
            <p className="gal-count" aria-live="polite">{v + 1} / {n}<span className="sr-only">, {t.of(v + 1, n)}</span></p>
          </>
        ) : null}
      </div>
      {n > 1 ? (
        <div id="thumbs" role="group" aria-label={t.thumbs} style={{ gridTemplateColumns: `repeat(${Math.min(n, 4)},1fr)` }}>
          {views.map((x, i) => (
            <button key={i} type="button" className="thumb" aria-pressed={i === v} aria-label={x.aria} onClick={() => go(i)}>
              <span className={`tb ${x.tone}`}><img src={x.src} alt="" draggable={false} /></span>
            </button>
          ))}
        </div>
      ) : null}
      {box !== null ? (
        <Lightbox slides={views.map((x) => ({ src: x.src, alt: x.alt }))} start={box} t={t}
          onClose={(last) => { setBox(null); go(last, false); window.setTimeout(() => opener.current?.focus({ preventScroll: true }), 0); }} />
      ) : null}
    </div>
  );
}
