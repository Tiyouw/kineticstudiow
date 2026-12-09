"use client";
import { useEffect, useRef } from "react";
import TiyoouwMark from "./TiyoouwMark";

/**
 * /links only: the tiyoouw credit stays on screen as a small pill at the bottom centre (FOBA's /links, option A).
 * It tucks away while the page scrolls, comes back 0.7 s after scrolling stops, and goes once the footer credit is
 * fully in view, so the credit never shows twice. Reduced motion: it only fades (see links.css).
 */
export default function CreditPill({ by }: { by: string }) {
  const pill = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const p = pill.current;
    const f = document.querySelector("#footer-bottom .f-tiyo");
    if (!p) return;
    let end = false, t = 0;
    // it never sits on the last button: while that button is in the pill's strip, the pill stays tucked away
    const covers = () => {
      const last = document.querySelector("#links .lk-list li:last-child .lk-btn");
      if (!last) return false;
      const r = last.getBoundingClientRect();
      const zone = window.innerHeight - (p.offsetHeight + (parseFloat(getComputedStyle(p).bottom) || 0) + 8);
      return r.bottom > zone && r.top < window.innerHeight;
    };
    const settle = () => { if (!end) p.classList.toggle("tuck", covers()); };
    const onScroll = () => {
      if (end) return;
      p.classList.add("tuck");
      window.clearTimeout(t);
      t = window.setTimeout(settle, 700);
    };
    settle();
    window.addEventListener("resize", settle);
    window.addEventListener("scroll", onScroll, { passive: true });
    let io: IntersectionObserver | undefined;
    if (f && "IntersectionObserver" in window) {
      io = new IntersectionObserver(([e]) => {
        end = e.isIntersecting;
        p.classList.toggle("gone", end);
        if (end) { window.clearTimeout(t); p.classList.remove("tuck"); } else settle();
      }, { threshold: 1 });
      io.observe(f);
    }
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", settle); window.clearTimeout(t); io?.disconnect(); };
  }, []);
  return (
    <a ref={pill} id="cr-pill" href="https://tiyoouw.com" target="_blank" rel="noopener">
      <TiyoouwMark motion="snap" trigger="manual" aria-hidden="true" />
      <span>{by} <b>tiyoouw.com</b></span>
    </a>
  );
}
