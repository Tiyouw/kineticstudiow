"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminCtx, I, cur, type Ctx, type Doc, type Row } from "./shared";
import { CatalogList, ItemEditor, newItem, type Kind } from "./Catalog";
import { ClientEditor, ClientsView } from "./Clients";
import { ContactView } from "./Contact";
import { JournalView } from "./Journal";
import { TextsView } from "./Texts";
import { StatsView } from "./Stats";
import { ThreadsView } from "./Threads";
import { TestimonialsView } from "./Testimonials";
import { GuideView } from "./Guide";
import { LinksView } from "./Links";

/** What the one "Terbitkan" button publishes: catalogue, clients, contact, page texts. Journal posts publish from their own page. */
const SCOPE = (t: string) => ["product", "project", "clientMark", "settings", "testimonial", "order", "links"].includes(t) || t.startsWith("copy_");
const LABEL: Record<string, string> = { product: "Shop", project: "Work", clientMark: "Klien", settings: "Kontak", testimonial: "Testimoni", order: "Urutan", links: "Links" };
const nameOf = (r: Row) => {
  const d = cur(r);
  if (r.type === "order") return `Urutan ${({ product: "Shop", project: "Work", clientMark: "Klien" } as Record<string, string>)[r.id.slice(6)] ?? ""}`;
  if (r.type === "links") return "Halaman Links";
  return d.name || d.title?.en || d.title?.id || d.who?.id || (r.type.startsWith("copy_") ? `Teks: ${r.type.slice(5)}` : r.id);
};

export type Edit = { kind: Kind | "client"; id: string; isNew?: boolean; doc?: Doc } | null;

export default function AdminApp({ csrf, initialTab, dicts, copyTitles }: { csrf: string; initialTab: string; dicts: Ctx["dicts"]; copyTitles: Record<string, string> }) {
  const [tab, setTab] = useState(initialTab);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [threads, setThreads] = useState<Ctx["threads"]>({ configured: false, accounts: [] });
  const [edit, setEdit] = useState<Edit>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const f = () => setDesktop(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);

  const toast = useCallback((s: string) => {
    setMsg(s);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(""), 3200);
  }, []);

  const api = useCallback(async <T,>(path: string, body?: unknown): Promise<T> => {
    const res = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json", "x-csrf": csrf }, body: JSON.stringify(body) });
    if (res.status === 401) { window.location.href = "/admin/login"; throw new Error("Sesi habis"); }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.message ?? `Gagal (${res.status})`);
    return j as T;
  }, [csrf]);

  const reload = useCallback(async () => {
    const d = await api<{ docs: Row[]; threads: Ctx["threads"] }>("/api/admin/data");
    setRows(d.docs);
    setThreads(d.threads);
  }, [api]);

  useEffect(() => { reload().catch((e) => toast(String(e.message ?? e))); }, [reload, toast]);

  const save = useCallback(async (docs: Doc[]) => {
    await api("/api/admin/save", { docs });
    await reload();
  }, [api, reload]);

  const ctx: Ctx | null = rows ? { rows, reload, api, save, toast, threads, csrf, desktop, dicts, copyTitles } : null;
  const pending = useMemo(() => (rows ?? []).filter((r) => r.draft && SCOPE(r.type)), [rows]);
  const unchecked = useMemo(() => (rows ?? []).filter((r) => r.type === "clientMark" && cur(r).unconfirmed === true).length, [rows]);

  async function publish() {
    if (!pending.length) return;
    setBusy(true);
    try {
      const r = await api<{ published: string[] }>("/api/admin/publish", { ids: pending.map((p) => p.id) });
      await reload();
      toast(`${r.published.length} perubahan sudah tayang di website.`);
    } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  async function discard(id: string) {
    await api("/api/admin/discard", { id });
    await reload();
    toast("Perubahan dibuang.");
  }
  async function logout() {
    await api("/api/admin/logout", {});
    window.location.href = "/admin/login";
  }

  const go = (k: string) => {
    setTab(k);
    setEdit(null);
    window.history.replaceState(null, "", k === "shop" ? "/admin" : `/admin/${k}`);
  };

  const pubBtn = (
    <button type="button" className="btn" disabled={!pending.length || busy} onClick={publish}>
      <I n="send" />{busy ? "Menerbitkan..." : `Terbitkan${pending.length ? ` (${pending.length})` : ""}`}
    </button>
  );

  const TABS: [string, string, string, number?][] = [["shop", "Shop", "shop"], ["work", "Work", "work"], ["clients", "Klien", "users", unchecked], ["contact", "Kontak", "phone"], ["more", "Lainnya", "menu"]];
  const wide = ["journal", "stats", "texts", "guide", "threads", "testimonials", "links", "more"].includes(tab);
  const mainTab = TABS.some(([k]) => k === tab) ? tab : "more";

  let body: React.ReactNode = <p className="muted">Memuat...</p>;
  if (ctx) {
    if (tab === "shop" || tab === "work") body = <CatalogList kind={tab === "shop" ? "product" : "project"} onOpen={(id) => setEdit({ kind: tab === "shop" ? "product" : "project", id })} onNew={() => setEdit(newItem(tab === "shop" ? "product" : "project", ctx.rows))} />;
    else if (tab === "clients") body = <ClientsView onOpen={(id) => setEdit({ kind: "client", id })} />;
    else if (tab === "contact") body = <ContactView />;
    else if (tab === "journal") body = <JournalView />;
    else if (tab === "texts") body = <TextsView />;
    else if (tab === "stats") body = <StatsView />;
    else if (tab === "threads") body = <ThreadsView />;
    else if (tab === "testimonials") body = <TestimonialsView />;
    else if (tab === "guide") body = <GuideView />;
    else if (tab === "links") body = <LinksView />;
    else body = (
      <>
        <div className="secthead"><h2 className="disp">Lainnya</h2></div>
        <div className="more">
          <button type="button" onClick={() => go("journal")}><I n="book" /><span><b>Journal &amp; Agenda</b><span className="s">Tulisan, post Threads, jadwal</span></span></button>
          <button type="button" onClick={() => go("threads")}><I n="at" /><span><b>Akun Threads</b><span className="s">Sambungkan atau putuskan</span></span></button>
          <button type="button" onClick={() => go("stats")}><I n="chart" /><span><b>Statistik</b><span className="s">Klik WhatsApp/email, pengunjung, Threads</span></span></button>
          <button type="button" onClick={() => go("texts")}><I n="type" /><span><b>Teks halaman</b><span className="s">Semua tulisan di website, English &amp; Indonesia</span></span></button>
          <button type="button" onClick={() => go("links")}><I n="ext" /><span><b>Links (bio Instagram)</b><span className="s">Tombol di halaman /links: urutan, sembunyikan, tambah</span></span></button>
          <button type="button" onClick={() => go("testimonials")}><I n="quote" /><span><b>Testimoni</b><span className="s">Kutipan klien</span></span></button>
          <button type="button" onClick={() => go("guide")}><I n="help" /><span><b>Panduan</b><span className="s">Cara pakai admin ini</span></span></button>
          <a href="/api/draft-mode/enable?to=/" target="_blank" rel="noopener"><I n="eye" /><span><b>Pratinjau website</b><span className="s">Website dengan perubahan yang belum terbit</span></span></a>
          <button type="button" onClick={logout}><I n="out" /><span><b>Keluar</b><span className="s">Keluar dari perangkat ini</span></span></button>
        </div>
      </>
    );
  }

  const editor = ctx && edit ? (
    edit.kind === "client" ? <ClientEditor id={edit.id} onClose={() => setEdit(null)} /> : <ItemEditor edit={edit} onClose={() => setEdit(null)} />
  ) : null;

  const pendingPanel = (
    <>
      <div className="lbl" style={{ marginBottom: 8 }}>Belum terbit</div>
      {pending.length ? (
        <ul style={{ margin: "0 0 16px", padding: 0, listStyle: "none" }}>
          {pending.map((r) => (
            <li key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderBottom: "1px solid rgba(28,60,109,.18)" }}>
              <span style={{ flex: 1, minWidth: 0 }}><b>{nameOf(r)}</b> <span className="muted small">· {LABEL[r.type] ?? "Teks"}{r.published ? "" : " · baru"}</span></span>
              <button type="button" className="btn line sm" onClick={() => discard(r.id)}>Buang</button>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Tidak ada perubahan. Pilih item untuk mengubah, atau tambah yang baru.</p>}
      {pubBtn}
      <p className="muted small">Terbitkan = semua perubahan di atas tayang di website dalam beberapa detik.</p>
    </>
  );

  return (
    <AdminCtx.Provider value={ctx as Ctx}>
      <div id="app" className={wide ? "wide" : ""}>
        <header id="top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/badge-full.png" alt="Kinetic" />
          <div className="ttl">
            <div className="disp">Kinetic Admin</div>
            {pending.length && !desktop ? (
              <button type="button" className="muted small" style={{ border: 0, background: "none", padding: 0, textDecoration: "underline", textAlign: "left" }} onClick={() => setEdit({ kind: "pending" as any, id: "" })}>{pending.length} belum terbit · lihat</button>
            ) : <div className="muted small">{pending.length ? `${pending.length} perubahan belum terbit` : "Semua sudah tayang"}</div>}
          </div>
          {pubBtn}
        </header>
        <nav id="tabs" aria-label="Menu">
          {TABS.map(([k, l, ic, n]) => (
            <button key={k} type="button" className={mainTab === k ? "on" : ""} aria-current={mainTab === k ? "page" : undefined} onClick={() => go(k)}>
              <I n={ic} />{l}{n ? <span className="badge">{n}</span> : null}
            </button>
          ))}
        </nav>
        <main id="body">{body}</main>
        {desktop && !wide ? <aside id="panel">{editor && (edit as any)?.kind !== "pending" ? editor : pendingPanel}</aside> : null}
        {!desktop && (tab === "shop" || tab === "work") && ctx ? (
          <button id="fab" type="button" className="btn" aria-label={tab === "shop" ? "Tambah ilustrasi" : "Tambah karya"} onClick={() => setEdit(newItem(tab === "shop" ? "product" : "project", ctx.rows))}><I n="plus" /></button>
        ) : null}
        {!desktop && edit ? (
          <div className="sheet" onClick={(e) => { if (e.target === e.currentTarget) setEdit(null); }}>
            <div className="pan">{(edit as any).kind === "pending" ? <><div className="sh-h"><h2 className="disp">Belum terbit</h2><button type="button" className="ib" aria-label="Tutup" onClick={() => setEdit(null)}><I n="x" /></button></div>{pendingPanel}</> : editor}</div>
          </div>
        ) : null}
        {msg ? <div id="toast" role="status">{msg}</div> : null}
      </div>
    </AdminCtx.Provider>
  );
}
