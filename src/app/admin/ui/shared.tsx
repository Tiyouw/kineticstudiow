"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { createContext, useContext, useState, type ReactNode } from "react";

export type Doc = { _id: string; _type: string; [k: string]: any };
export type Row = { id: string; type: string; published: Doc | null; draft: Doc | null; updatedAt: string };
export type Img = { _type: "image"; id: string; w: number; h: number; ext: string; hotspot?: { x: number; y: number }; _key?: string };

export const MEDIA = (process.env.NEXT_PUBLIC_MEDIA_URL || "https://kinetic-api.tio-rmx.workers.dev").replace(/\/$/, "");
const SIZES = [480, 960, 1600];
export function imgSrc(img: any, want = 480) {
  if (!img || img._type !== "image" || !img.id) return "";
  const s: number[] = [];
  for (const n of SIZES) { if (n > img.w && s.length) break; s.push(Math.min(n, img.w)); }
  const n = s.find((x) => x >= want) ?? s[s.length - 1];
  return `${MEDIA}/img/${img.id}/w${n}.webp`;
}

export const cur = (r: Row) => (r.draft ?? r.published) as Doc;
export const uid = (p: string) => `${p}-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
export const key = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/* ---------- the admin's context: data, API, toast ---------- */

export type Ctx = {
  rows: Row[];
  reload: () => Promise<void>;
  api: <T = any>(path: string, body?: unknown) => Promise<T>;
  save: (docs: Doc[]) => Promise<void>;
  toast: (t: string) => void;
  threads: { configured: boolean; accounts: { id: string; username: string | null; connected: boolean; expiresAt: string | null; lastError: string | null }[] };
  csrf: string;
  desktop: boolean;
  dicts: Record<string, { en: any; id: any }>;
  copyTitles: Record<string, string>;
};
export const AdminCtx = createContext<Ctx>(null as unknown as Ctx);
export const useAdmin = () => useContext(AdminCtx);

/* ---------- icons (Lucide paths, stroke = currentColor) ---------- */

const P: Record<string, ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  up: <path d="m18 15-6-6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  back: <path d="m15 18-6-6 6-6" />,
  next: <path d="m9 18 6-6-6-6" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  grip: <><circle cx="9" cy="6" r="1" /><circle cx="15" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="18" r="1" /><circle cx="15" cy="18" r="1" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  trash: <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />,
  shop: <><path d="M3 9h18l-2 11H5L3 9Z" /><path d="M8 9V6a4 4 0 0 1 8 0v3" /></>,
  work: <><rect x="3" y="7" width="18" height="13" rx="1" /><path d="M8 7V4h8v3" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6 6 0 0 0-4-5.6" /></>,
  phone: <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z" />,
  send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  ext: <path d="M15 3h6v6M10 14 21 3M21 14v7H3V3h7" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  book: <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14ZM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />,
  chart: <path d="M3 3v18h18M7 15l4-4 3 3 5-6" />,
  type: <path d="M4 7V4h16v3M9 20h6M12 4v16" />,
  quote: <path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6" />,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h0" /></>,
  at: <><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" /></>,
  out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
};
export const I = ({ n }: { n: keyof typeof P | string }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
);

/* ---------- small controls ---------- */

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className={"sw" + (on ? " on" : "")} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function SwitchRow({ on, onChange, title, hint }: { on: boolean; onChange: (v: boolean) => void; title: string; hint?: string }) {
  return (
    <div className="switchrow">
      <span><b>{title}</b>{hint ? <><br /><span className="muted small">{hint}</span></> : null}</span>
      <Switch on={on} onChange={onChange} label={title} />
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Text({ label, value, onChange, long, hint, placeholder, type = "text", inputMode }: {
  label: string; value: string | undefined; onChange: (v: string) => void; long?: boolean; hint?: string; placeholder?: string; type?: string; inputMode?: "numeric" | "email" | "url" | "text";
}) {
  return (
    <label className="field">
      <span className="lbl">{label}</span>
      {long ? <textarea value={value ?? ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /> : <input type={type} inputMode={inputMode} value={value ?? ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

/** One text in English and Indonesian, one language at a time (phone-friendly). */
export function L10n({ label, value, onChange, long, hint, placeholder }: {
  label: string; value: { en?: string; id?: string } | undefined; onChange: (v: { en: string; id: string }) => void; long?: boolean; hint?: string; placeholder?: { en?: string; id?: string };
}) {
  const [lang, setLang] = useState<"en" | "id">("en");
  const v = { en: value?.en ?? "", id: value?.id ?? "" };
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <Seg label={`${label}: bahasa`} value={lang} options={[["en", "English"], ["id", "Indonesia"]]} onChange={setLang} />
      {long ? (
        <textarea aria-label={`${label} (${lang === "en" ? "English" : "Indonesia"})`} value={v[lang]} placeholder={placeholder?.[lang]} onChange={(e) => onChange({ ...v, [lang]: e.target.value })} />
      ) : (
        <input aria-label={`${label} (${lang === "en" ? "English" : "Indonesia"})`} value={v[lang]} placeholder={placeholder?.[lang]} onChange={(e) => onChange({ ...v, [lang]: e.target.value })} />
      )}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/* ---------- photos: straight to R2, then WebP sizes + share JPEG made on the server ---------- */

export async function uploadImage(file: File, api: Ctx["api"]): Promise<Img> {
  const type = file.type || (/\.heic$/i.test(file.name) ? "image/heic" : "");
  const up = await api<{ id: string; ext: string; url: string }>("/api/admin/upload", { type, size: file.size });
  const put = await fetch(up.url, { method: "PUT", body: file, headers: { "content-type": type } });
  if (!put.ok) throw new Error("Upload gagal. Coba lagi.");
  const r = await api<{ image: Img }>("/api/admin/image", { id: up.id, ext: up.ext });
  return r.image;
}

/** One photo: tap to choose (or replace); tap the picture again with "Titik fokus" on to set where cards crop around. */
export function ImageField({ label, value, onChange, wide, hint, focus = true }: { label: string; value: Img | null | undefined; onChange: (v: Img | null) => void; wide?: boolean; hint?: string; focus?: boolean }) {
  const { api, toast } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(false);
  async function choose(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    try { onChange(await uploadImage(f, api)); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  const hs = value?.hotspot;
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className={"drop" + (wide ? " wide" : "") + (busy ? " busy" : "")}
        onClick={pick && value ? (e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          onChange({ ...value, hotspot: { x: +((e.clientX - r.left) / r.width).toFixed(3), y: +((e.clientY - r.top) / r.height).toFixed(3) } });
          setPick(false);
        } : undefined}>
        {value ? <img src={imgSrc(value, 480)} alt="" style={hs ? { objectPosition: `${hs.x * 100}% ${hs.y * 100}%` } : undefined} /> : (<><I n="image" /><b>{busy ? "Mengunggah..." : "Tap untuk pilih foto"}</b><span className="muted small">JPG, PNG atau HEIC dari galeri. Aslinya disimpan; website memakai versi WebP.</span></>)}
        {value && hs && !wide ? <span className="focus" style={{ left: `${hs.x * 100}%`, top: `${hs.y * 100}%` }} /> : null}
        {!pick ? <input type="file" accept="image/*" aria-label={`${label}: pilih foto`} onChange={(e) => choose(e.target.files?.[0])} /> : null}
      </div>
      {value ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {focus && !wide ? <button type="button" className="btn line sm" onClick={() => setPick(!pick)}>{pick ? "Tap di foto..." : "Titik fokus"}</button> : null}
          <button type="button" className="btn line sm" onClick={() => onChange(null)}>Hapus foto</button>
        </div>
      ) : null}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Gallery({ label, value, onChange, max = 12 }: { label: string; value: Img[] | undefined; onChange: (v: Img[]) => void; max?: number }) {
  const { api, toast } = useAdmin();
  const [busy, setBusy] = useState(false);
  const list = value ?? [];
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const out = [...list];
    for (const f of Array.from(files).slice(0, max - list.length)) {
      try { out.push({ ...(await uploadImage(f, api)), _key: key() }); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    }
    onChange(out);
    setBusy(false);
  }
  const move = (i: number, d: number) => { const o = [...list]; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; onChange(o); };
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className={"gal" + (busy ? " busy" : "")}>
        {list.map((g, i) => (
          <div className="g" key={g._key ?? g.id + i}>
            <img src={imgSrc(g, 480)} alt="" />
            <button type="button" className="x" aria-label="Hapus dari galeri" onClick={() => onChange(list.filter((_, j) => j !== i))}><I n="x" /></button>
            {i ? <button type="button" className="ib" style={{ position: "absolute", left: 0, bottom: 0, width: 30, height: 30, background: "var(--chalk)" }} aria-label="Geser ke kiri" onClick={() => move(i, -1)}><I n="back" /></button> : null}
          </div>
        ))}
        {list.length < max ? <label className="add" aria-label="Tambah foto ke galeri">{busy ? "..." : <I n="plus" />}<input type="file" accept="image/*" multiple onChange={(e) => add(e.target.files)} /></label> : null}
      </div>
    </div>
  );
}

export function Confirm({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="rev" role="alertdialog" aria-label="Konfirmasi">
      <p style={{ margin: "0 0 12px", fontWeight: 700 }}>{text}</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button type="button" className="btn" onClick={onYes}>Ya</button>
        <button type="button" className="btn line" onClick={onNo}>Batal</button>
      </div>
    </div>
  );
}
