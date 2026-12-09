"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * A short, playful move on the Kinetic logos ([data-wiggle] = its keyframes name, see site.css): on mouse hover, on a
 * tap, on keyboard focus, and once on load for [data-wiggle-load] (the /links mascot). Transform and filter only, so
 * nothing moves around it. With prefers-reduced-motion nothing plays (and the CSS has no animation either).
 */
export default function LogoWiggle() {
  const path = usePathname();
  useEffect(() => {
    const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = (el: Element | null) => {
      if (!el || reduced()) return;
      el.classList.remove("wiggling");
      void (el as HTMLElement).offsetWidth; // restart when it is already playing
      el.classList.add("wiggling");
    };
    const target = (e: Event) => (e.target as Element | null)?.closest?.("[data-wiggle]") ?? null;
    const onOver = (e: PointerEvent) => { if (e.pointerType === "mouse") { const el = target(e); if (el && !el.classList.contains("wiggling")) play(el); } };
    const onDown = (e: PointerEvent) => { if (e.pointerType !== "mouse") play(target(e)); };
    const onFocus = (e: FocusEvent) => {
      // keyboard focus lands on the logo's link, the animated image sits inside it
      const t = e.target as Element;
      const el = target(e) ?? t.querySelector?.("[data-wiggle]") ?? null;
      if (el && t.matches(":focus-visible")) play(el);
    };
    const onEnd = (e: AnimationEvent) => { if (e.animationName.startsWith("wig-")) (e.target as Element).classList.remove("wiggling"); };
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("animationend", onEnd);
    // the /links mascot says hello once, after its own entrance
    const t = window.setTimeout(() => play(document.querySelector("[data-wiggle-load]")), 1300);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("animationend", onEnd);
    };
  }, [path]);
  return null;
}
