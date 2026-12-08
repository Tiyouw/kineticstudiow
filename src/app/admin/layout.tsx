import "./admin.css";
import type { Metadata, Viewport } from "next";
import { Anton, Barlow } from "next/font/google";

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton", display: "swap" });
const barlow = Barlow({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--font-barlow", display: "swap" });

// the green mascot tells the admin apart from the site (blue) in the browser's tabs
export const metadata: Metadata = {
  title: "Kinetic Admin",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: { icon: "/assets/studio-icon-64.png", apple: "/assets/studio-icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#1C3C6D", width: "device-width", initialScale: 1 };

/** The admin (replaces the Sanity Studio) has its own root layout: none of the site's chrome. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${anton.variable} ${barlow.variable}`}>
      <body>{children}</body>
    </html>
  );
}
