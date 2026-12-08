import type { ClientMark, Product, Project, Testimonial } from "./types";

/* Seed for an empty CMS (scripts/seed-sanity.ts). The placeholders are gone: nothing fake is seeded. The site reads Sanity, not this file. */

const A = (f: string) => `/assets/${f}`;

export const products: Product[] = [];


export const projects: Omit<Project, "slug">[] = [
  {
    id: "01", category: "brand", real: true, image: A("badge-full.png"), tone: "",
    title: { id: "Identitas brand Kinetic", en: "Kinetic brand identity" },
    year: { id: "2026", en: "2026" },
    client: { id: "Kinetic Studiow (studio sendiri)", en: "Kinetic Studiow (own studio)" },
    services: { id: "Badge, maskot, wordmark script, pennant", en: "Badge, mascot, script wordmark, pennant" },
    description: {
      id: "Identitas studio sendiri: badge, maskot Blue Jay, wordmark script, dan pennant.",
      en: "The studio's own identity: badge, Blue Jay mascot, script wordmark and pennant.",
    },
    gallery: [A("mascot-full.png"), A("wordmark-script.png"), A("pennant-flag.png")],
  },
];

export const clientMarks: ClientMark[] = [];

export const testimonials: Testimonial[] = [];
