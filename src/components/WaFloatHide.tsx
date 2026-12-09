"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** The floating WhatsApp button steps aside while the red CTA band or the footer (both with their own WhatsApp link)
 *  is on screen, so there is only ever one WhatsApp button in view. */
export default function WaFloatHide() {
  const path = usePathname();
  useEffect(() => {
    const btn = document.getElementById("wa-float");
    const targets = [document.getElementById("cta"), document.querySelector("footer")].filter(Boolean) as Element[];
    if (!btn || !targets.length || typeof IntersectionObserver === "undefined") return;
    const seen = new Set<Element>();
    const io = new IntersectionObserver((es) => {
      for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
      btn.classList.toggle("wa-away", seen.size > 0);
    }, { rootMargin: "0px 0px -80px 0px" });
    targets.forEach((t) => io.observe(t));
    return () => { io.disconnect(); btn.classList.remove("wa-away"); };
  }, [path]);
  return null;
}
