import { redirect } from "next/navigation";
import { getSession } from "@/cms/auth";
import { COPY_TITLES, DICTS } from "@/i18n/dicts";
import AdminApp from "../ui/AdminApp";

export const dynamic = "force-dynamic";

const TABS = ["shop", "work", "clients", "contact", "more", "journal", "threads", "stats", "texts", "testimonials", "guide"];

/** /admin, /admin/shop, /admin/threads (Threads sends people back here) ... one app, the tab from the address. */
export default async function AdminPage({ params }: { params: Promise<{ tab?: string[] }> }) {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  const tab = (await params).tab?.[0];
  // page texts in code: the defaults the Teks halaman editor shows under each field
  const dicts = Object.fromEntries(Object.entries(DICTS).map(([k, d]) => [k, { en: d.en, id: d.id }]));
  return <AdminApp csrf={s.csrf} email={s.email} initialTab={tab && TABS.includes(tab) ? tab : "shop"} dicts={dicts} copyTitles={COPY_TITLES} />;
}
