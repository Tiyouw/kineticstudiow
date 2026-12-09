"use client";
/* eslint-disable @next/next/no-img-element -- CMS images from R2, plain <img> like the rest of the site */
import "@/styles/gallery.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Locale } from "@/lib/i18n";

export type Slide = { src: string; alt: string; tone?: string };

export const T = {
  en: { region: "Project images", prev: "Previous image", next: "Next image", zoom: "Enlarge image", thumbs: "Choose an image",
        close: "Close", zoomIn: "Zoom in", zoomOut: "Zoom out", of: (i: number, n: number) => `Image ${i} of ${n}`, hint: "Scroll or pinch to zoom, drag to move" },
  id: { region: "Gambar project", prev: "Gambar sebelumnya", next: "Gambar berikutnya", zoom: "Perbesar gambar", thumbs: "Pilih gambar",
        close: "Tutup", zoomIn: "Perbesar", zoomOut: "Perkecil", of: (i: number, n: number) => `Gambar ${i} dari ${n}`, hint: "Scroll atau cubit untuk zoom, geser untuk memindah" },
};

export const Arrow = ({ dir }: { dir: "l" | "r" }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {dir === "l" ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}
  </svg>
);
export const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A project's images: one at a time, slid by arrows, keyboard, touch swipe (native scroll snap) or the thumbnails.
 * A click opens the lightbox, where the image zooms (wheel, pinch, double click, buttons) and pans (drag).
 */
export default function Gallery({ slides, locale, variant }: { slides: Slide[]; locale: Locale; variant: "page" | "sheet" }) {
  const t = T[locale] ?? T.en;
  const [idx, setIdx] = useState(0);
  const [box, setBox] = useState<number | null>(null); // lightbox open at this index
  const track = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const n = slides.length;

  const go = useCallback((i: number, smooth = true) => {
    const el = track.current;
    if (!el) return;
    const k = Math.max(0, Math.min(n - 1, i));
    el.scrollTo({ left: k * el.clientWidth, behavior: smooth && !reduced() ? "smooth" : "auto" });
    setIdx(k);
  }, [n]);

  // the track scrolls by touch too: the index follows it
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const k = Math.round(el.scrollLeft / el.clientWidth);
    if (k !== idx) setIdx(k);
  };

  // keep the chosen thumbnail in view
  useEffect(() => {
    const b = thumbs.current?.children[idx] as HTMLElement | undefined;
    if (b && thumbs.current) {
      const r = thumbs.current;
      const left = b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2;
      r.scrollTo({ left, behavior: reduced() ? "auto" : "smooth" });
    }
  }, [idx]);

  // a resize keeps the current slide in place
  useEffect(() => {
    const onResize = () => go(idx, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [go, idx]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
    else if (e.key === "Home") { e.preventDefault(); go(0); }
    else if (e.key === "End") { e.preventDefault(); go(n - 1); }
  };

  if (!n) return null;
  const many = n > 1;

  return (
    <div className={`gal gal-${variant}`} role="region" aria-roledescription="carousel" aria-label={t.region} onKeyDown={onKey}>
      <div className="gal-view">
        <div className="gal-track" ref={track} onScroll={onScroll} tabIndex={-1}>
          {slides.map((s, i) => (
            <div key={s.src + i} className={`gal-slide ${s.tone ?? ""}`} role="group" aria-roledescription="slide" aria-label={t.of(i + 1, n)} aria-hidden={i !== idx}>
              <button type="button" className="gal-zoom" tabIndex={i === idx ? 0 : -1} aria-label={`${t.zoom}: ${s.alt}`}
                onClick={(e) => { opener.current = e.currentTarget; setBox(i); }}>
                <img src={s.src} alt={s.alt} loading={i === 0 ? "eager" : "lazy"} draggable={false} {...(i === 0 && variant === "page" ? { fetchPriority: "high" as const } : {})} />
              </button>
            </div>
          ))}
        </div>
        {many ? (
          <>
            <button type="button" className="gal-arrow gal-prev" aria-label={t.prev} disabled={idx === 0} onClick={() => go(idx - 1)}><Arrow dir="l" /></button>
            <button type="button" className="gal-arrow gal-next" aria-label={t.next} disabled={idx === n - 1} onClick={() => go(idx + 1)}><Arrow dir="r" /></button>
            <p className="gal-count" aria-live="polite">{idx + 1} / {n}<span className="sr-only">, {t.of(idx + 1, n)}</span></p>
          </>
        ) : null}
      </div>
      {many ? (
        <div className="gal-thumbs" ref={thumbs} role="group" aria-label={t.thumbs}>
          {slides.map((s, i) => (
            <button key={s.src + i} type="button" className={`gal-thumb ${s.tone ?? ""}`} aria-label={t.of(i + 1, n)} aria-current={i === idx ? "true" : undefined} onClick={() => go(i)}>
              <img src={s.src} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      ) : null}
      {box !== null ? (
        <Lightbox slides={slides} start={box} t={t}
          onClose={(last) => { setBox(null); go(last, false); window.setTimeout(() => opener.current?.isConnected ? opener.current.focus({ preventScroll: true }) : (track.current?.querySelector<HTMLElement>(".gal-slide[aria-hidden=false] .gal-zoom")?.focus({ preventScroll: true })), 0); }} />
      ) : null}
    </div>
  );
}

const MAX = 5;

export function Lightbox({ slides, start, t, onClose }: { slides: Slide[]; start: number; t: (typeof T)["en"]; onClose: (idx: number) => void }) {
  const [i, setI] = useState(start);
  const [scale, setScale] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pic = useRef<HTMLImageElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  // the live transform, kept outside React state so dragging stays smooth
  const v = useRef({ s: 1, x: 0, y: 0 });
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ d: number; s: number; mx: number; my: number; x: number; y: number; sx: number; sy: number; moved: boolean; bg?: boolean } | null>(null);
  const n = slides.length;

  const paint = (animate = false) => {
    const el = pic.current;
    if (!el) return;
    el.style.transition = animate && !reduced() ? "transform .22s ease" : "none";
    el.style.transform = `translate3d(${v.current.x}px, ${v.current.y}px, 0) scale(${v.current.s})`;
    setScale(v.current.s);
  };
  /** keeps the image from being dragged off screen */
  const clamp = () => {
    const st = stage.current, el = pic.current;
    if (!st || !el) return;
    const { s } = v.current;
    if (s <= 1) { v.current = { s: 1, x: 0, y: 0 }; return; }
    const mx = Math.max(0, (el.offsetWidth * s - st.clientWidth) / 2);
    const my = Math.max(0, (el.offsetHeight * s - st.clientHeight) / 2);
    v.current.x = Math.max(-mx, Math.min(mx, v.current.x));
    v.current.y = Math.max(-my, Math.min(my, v.current.y));
  };
  /** zoom to `s`, keeping the point (px, py) (relative to the stage's centre) where it is */
  const zoomAt = useCallback((s: number, px = 0, py = 0, animate = false) => {
    const c = v.current;
    const ns = Math.max(1, Math.min(MAX, s));
    const k = ns / c.s;
    v.current = { s: ns, x: px - (px - c.x) * k, y: py - (py - c.y) * k };
    clamp();
    paint(animate);
  }, []);
  const reset = () => { v.current = { s: 1, x: 0, y: 0 }; paint(); };
  const step = useCallback((d: number) => {
    setI((x) => Math.max(0, Math.min(n - 1, x + d)));
    v.current = { s: 1, x: 0, y: 0 };
    if (pic.current) { pic.current.style.transition = "none"; pic.current.style.transform = "none"; }
    setScale(1);
  }, [n]);

  const close = useCallback(() => onClose(i), [onClose, i]);

  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    closeBtn.current?.focus({ preventScroll: true });
    // capture: the lightbox handles keys before the work sheet underneath (its Esc would close the sheet too)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); step(-1); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); step(1); return; }
      if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(v.current.s * 1.5, 0, 0, true); return; }
      if (e.key === "-") { e.preventDefault(); zoomAt(v.current.s / 1.5, 0, 0, true); return; }
      if (e.key === "Tab" && root.current) {
        e.stopPropagation();
        const els = Array.from(root.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (!els.length) return;
        const first = els[0], last = els[els.length - 1];
        if (!root.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); html.style.overflow = prev; };
  }, [close, step, zoomAt]);

  // wheel zoom needs a non-passive listener to stop the page from scrolling
  useEffect(() => {
    const st = stage.current;
    if (!st) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = st.getBoundingClientRect();
      zoomAt(v.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    st.addEventListener("wheel", onWheel, { passive: false });
    return () => st.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const rel = (x: number, y: number) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  };
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    try { stage.current?.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...ptrs.current.values()];
    const c = v.current;
    if (ps.length === 2) {
      const m = rel((ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2);
      gesture.current = { d: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), s: c.s, mx: m.x, my: m.y, x: c.x, y: c.y, sx: 0, sy: 0, moved: true };
    } else {
      gesture.current = { d: 0, s: c.s, mx: 0, my: 0, x: c.x, y: c.y, sx: e.clientX, sy: e.clientY, moved: false, bg: e.target === stage.current };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId) || !gesture.current) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const ps = [...ptrs.current.values()];
    if (ps.length >= 2 && g.d) {
      const d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      const m = rel((ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2);
      const ns = Math.max(1, Math.min(MAX, g.s * (d / g.d)));
      const k = ns / g.s;
      v.current = { s: ns, x: m.x - (g.mx - g.x) * k, y: m.y - (g.my - g.y) * k };
      clamp(); paint();
      return;
    }
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true;
    if (v.current.s > 1) {
      v.current.x = g.x + dx; v.current.y = g.y + dy;
      clamp(); paint();
    } else if (pic.current) {
      // not zoomed: the image follows the finger, a long enough swipe changes the image
      pic.current.style.transition = "none";
      pic.current.style.transform = `translate3d(${dx}px,0,0)`;
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size === 1 && g?.d) {
      // one finger left after a pinch: carry on as a pan from here
      const [p] = [...ptrs.current.values()];
      gesture.current = { d: 0, s: v.current.s, mx: 0, my: 0, x: v.current.x, y: v.current.y, sx: p.x, sy: p.y, moved: true };
      return;
    }
    if (ptrs.current.size) return;
    gesture.current = null;
    if (!g) return;
    const dx = e.clientX - g.sx;
    if (v.current.s <= 1 && !g.d) {
      if (dx < -60 && i < n - 1) return step(1);
      if (dx > 60 && i > 0) return step(-1);
      paint(true); // spring back
      // a plain tap on the backdrop (not the picture) closes
      if (!g.moved && g.bg) close();
    }
  };
  const onDouble = (e: React.MouseEvent) => {
    const p = rel(e.clientX, e.clientY);
    if (v.current.s > 1) { v.current = { s: 1, x: 0, y: 0 }; paint(true); } else zoomAt(2.5, p.x, p.y, true);
  };

  const s = slides[i];
  return createPortal(
    <div className="lbx" ref={root} role="dialog" aria-modal="true" aria-label={s.alt}>
      <div className="lbx-bar">
        <p className="lbx-count" aria-live="polite">{n > 1 ? `${i + 1} / ${n}` : null}<span className="sr-only">{t.of(i + 1, n)}</span></p>
        <p className="lbx-hint" aria-hidden="true">{t.hint}</p>
        <div className="lbx-tools">
          <button type="button" aria-label={t.zoomOut} disabled={scale <= 1} onClick={() => zoomAt(v.current.s / 1.5, 0, 0, true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
          <button type="button" aria-label={t.zoomIn} disabled={scale >= MAX} onClick={() => zoomAt(v.current.s * 1.5, 0, 0, true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
          </button>
          <button type="button" ref={closeBtn} className="lbx-close" aria-label={t.close} onClick={close}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </div>
      <div className={`lbx-stage${scale > 1 ? " zoomed" : ""}`} ref={stage}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onDoubleClick={onDouble}>
        <img key={s.src} ref={pic} src={s.src} alt={s.alt} draggable={false} onLoad={reset} />
        {n > 1 ? (
          <>
            <button type="button" className="gal-arrow lbx-prev" aria-label={t.prev} disabled={i === 0} onClick={() => step(-1)}><Arrow dir="l" /></button>
            <button type="button" className="gal-arrow lbx-next" aria-label={t.next} disabled={i === n - 1} onClick={() => step(1)}><Arrow dir="r" /></button>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
