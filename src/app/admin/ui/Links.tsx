"use client";
import { useState } from "react";
import { I, L10n, Switch, Text, cur, key, useAdmin, type Doc } from "./shared";
import { DEFAULT_LINKS, FIXED_URL, KIND_NAMES, safeUrl, type LinkItem, type LinksDoc } from "@/lib/links";

/** The /links page (Instagram bio): order, hide, add and rename its buttons. Saved as a draft; "Terbitkan" publishes. */
export function LinksView() {
  const { rows, save, toast } = useAdmin();
  const row = rows.find((r) => r.id === "links");
  const start = (): LinksDoc => {
    const d = row ? (cur(row) as unknown as Partial<LinksDoc>) : null;
    return structuredClone({ ...DEFAULT_LINKS, ...(d ?? {}), _id: "links", _type: "links", items: d?.items?.length ? d.items : DEFAULT_LINKS.items }) as LinksDoc;
  };
  const [doc, setDoc] = useState<LinksDoc>(start);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const items = doc.items;
  const setItems = (f: (xs: LinkItem[]) => LinkItem[]) => setDoc((d) => ({ ...d, items: f(d.items) }));
  const setItem = (k: string, patch: Partial<LinkItem>) => setItems((xs) => xs.map((x) => (x._key === k ? { ...x, ...patch } : x)));
  const move = (i: number, by: number) => setItems((xs) => {
    const j = i + by;
    if (j < 0 || j >= xs.length) return xs;
    const ys = xs.slice();
    [ys[i], ys[j]] = [ys[j], ys[i]];
    return ys;
  });
  const add = () => {
    const k = key();
    setItems((xs) => [...xs, { _key: k, kind: "link", label: { en: "", id: "" }, sub: { en: "", id: "" }, url: "https://" }]);
    setOpen(k);
  };

  async function submit() {
    for (const it of items) {
      const name = it.label.id || it.label.en || KIND_NAMES[it.kind];
      if (!it.label.en.trim() && !it.label.id.trim()) return setErr(`Isi nama tombol untuk "${KIND_NAMES[it.kind]}".`);
      if (!FIXED_URL.includes(it.kind) && !safeUrl(it.url)) return setErr(`Alamat "${name}" harus diawali https://`);
    }
    if (!items.some((x) => !x.hidden)) return setErr("Minimal satu tombol harus tampil.");
    setErr("");
    setBusy(true);
    try {
      await save([doc as unknown as Doc]);
      toast("Links tersimpan. Terbitkan untuk menayangkan.");
    } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  return (
    <>
      <div className="secthead">
        <div><h2 className="disp">Links</h2><span className="muted">Halaman kineticstudiow.com/links untuk bio Instagram</span></div>
        <a className="btn line sm" href="/api/draft-mode/enable?to=/links" target="_blank" rel="noopener"><I n="eye" />Pratinjau</a>
      </div>
      {row?.draft ? <p className="muted small">Ada perubahan yang belum terbit.</p> : null}
      <L10n label="Kalimat pembuka" value={doc.intro} onChange={(v) => setDoc((d) => ({ ...d, intro: v }))} hint="Satu kalimat pendek di bawah logo." />

      <div className="lbl" style={{ margin: "16px 0 8px" }}>Tombol (urutan dari atas)</div>
      <ul className="lk-admin" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((it, i) => {
          const isOpen = open === it._key;
          return (
            <li key={it._key} className={"row" + (it.hidden ? " off" : "")} style={{ display: "block" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <button type="button" className="ib" aria-label={`Naikkan ${it.label.id || it.label.en}`} disabled={i === 0} onClick={() => move(i, -1)}><I n="up" /></button>
                  <button type="button" className="ib" aria-label={`Turunkan ${it.label.id || it.label.en}`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><I n="down" /></button>
                </div>
                <div className="meta" style={{ flex: 1, minWidth: 0 }}>
                  <button type="button" className="nm" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : it._key)}>{it.label.id || it.label.en || "(tanpa nama)"}</button>
                  <div className="muted small">{KIND_NAMES[it.kind]}{it.hidden ? " · disembunyikan" : ""}</div>
                </div>
                <Switch label={`Tampilkan ${it.label.id || it.label.en}`} on={!it.hidden} onChange={(v) => setItem(it._key, { hidden: !v })} />
              </div>
              {isOpen ? (
                <div style={{ marginTop: 12 }}>
                  <L10n label="Nama tombol" value={it.label} onChange={(v) => setItem(it._key, { label: v })} />
                  <L10n label="Keterangan kecil (boleh kosong)" value={it.sub} onChange={(v) => setItem(it._key, { sub: v })}
                    hint={it.kind === "email" ? "Kosong = alamat email dari Kontak." : undefined} />
                  {FIXED_URL.includes(it.kind) ? (
                    <p className="muted small">{it.kind === "whatsapp" ? "Nomor dan pesan otomatis diambil dari Kontak; nomor tidak pernah ditulis di halaman." : it.kind === "email" ? "Alamat diambil dari Kontak." : "Membuka halaman website (bahasa mengikuti pengunjung)."}</p>
                  ) : (
                    <Text label="Alamat (URL)" type="url" inputMode="url" value={it.url} placeholder="https://" onChange={(v) => setItem(it._key, { url: v.trim() })} />
                  )}
                  {it.kind === "link" ? (
                    <button type="button" className="btn line sm" onClick={() => { setItems((xs) => xs.filter((x) => x._key !== it._key)); setOpen(null); }}><I n="trash" />Hapus tombol ini</button>
                  ) : <p className="muted small">Tombol bawaan tidak bisa dihapus; matikan saja supaya tidak tampil.</p>}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
        <button type="button" className="btn line" onClick={add}><I n="plus" />Tambah link</button>
        <button type="button" className="btn line" onClick={() => { setDoc(structuredClone(DEFAULT_LINKS)); setOpen(null); }}>Kembalikan bawaan</button>
      </div>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <button type="button" className="btn" style={{ marginTop: 16 }} disabled={busy} onClick={submit}><I n="check" />{busy ? "Menyimpan..." : "Simpan links"}</button>
    </>
  );
}
