"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { Confirm, Gallery, I, ImageField, L10n, Seg, Switch, SwitchRow, Text, cur, imgSrc, slugify, uid, useAdmin, type Doc, type Img, type Row } from "./shared";
import type { Edit } from "./AdminApp";

export type Kind = "product" | "project";

/* the site's order: the admin's order-<type> list first, then the old number order */
const cmp = (kind: Kind, ids: string[]) => {
  const at = new Map(ids.map((id, i) => [id, i]));
  return (a: Row, b: Row) => {
    const x = at.get(a.id) ?? Infinity, y = at.get(b.id) ?? Infinity;
    if (x !== y) return x < y ? -1 : 1;
    const p = cur(a), q = cur(b);
    if (kind === "product") return String(q.no ?? "") < String(p.no ?? "") ? -1 : String(q.no ?? "") > String(p.no ?? "") ? 1 : 0;
    return String(p.id ?? "") < String(q.id ?? "") ? -1 : String(p.id ?? "") > String(q.id ?? "") ? 1 : 0;
  };
};

export function useOrdered(kind: Kind | "clientMark", rows: Row[]) {
  return useMemo(() => {
    const orderRow = rows.find((r) => r.id === `order-${kind}`);
    const ids: string[] = orderRow ? cur(orderRow).ids ?? [] : [];
    const list = rows.filter((r) => r.type === kind);
    if (kind === "clientMark") {
      const at = new Map(ids.map((id, i) => [id, i]));
      return list.sort((a, b) => {
        const x = at.get(a.id) ?? Infinity, y = at.get(b.id) ?? Infinity;
        return x !== y ? (x < y ? -1 : 1) : (Number(cur(a).order ?? 0) - Number(cur(b).order ?? 0));
      });
    }
    return list.sort(cmp(kind, ids));
  }, [rows, kind]);
}

/** Saves a new order as one change: the order-<type> document. */
export async function saveOrder(kind: string, ids: string[], save: (d: Doc[]) => Promise<void>) {
  await save([{ _id: `order-${kind}`, _type: "order", of: kind, ids }]);
}

function chips(r: Row) {
  const d = cur(r);
  const out: React.ReactNode[] = [];
  if (d.isPlaceholder || d.real === false) out.push(<span key="ph" className="chip hid">Placeholder (tidak tampil)</span>);
  if (d.showOnSite === false) out.push(<span key="h" className="chip hid">Disembunyikan</span>);
  if (d.sold) out.push(<span key="s" className="chip sold">Terjual</span>);
  if (d.kind === "limited") out.push(<span key="l" className="chip">Limited</span>);
  if (d.unconfirmed) out.push(<span key="u" className="chip warn">Belum dicek</span>);
  if (!r.published) out.push(<span key="n" className="chip draft">Belum terbit</span>);
  else if (r.draft) out.push(<span key="c" className="chip draft">Diubah</span>);
  return out;
}

export function CatalogList({ kind, onOpen, onNew }: { kind: Kind; onOpen: (id: string) => void; onNew: () => void }) {
  const { rows, save, toast, desktop } = useAdmin();
  const list = useOrdered(kind, rows);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  async function move(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const ids = list.map((r) => r.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await saveOrder(kind, ids, save);
  }
  async function drop(target: string) {
    setOver(null);
    if (!drag || drag === target) return;
    const ids = list.map((r) => r.id).filter((x) => x !== drag);
    ids.splice(ids.indexOf(target), 0, drag);
    setDrag(null);
    await saveOrder(kind, ids, save);
  }
  async function toggle(r: Row) {
    const d = cur(r);
    await save([{ ...d, showOnSite: d.showOnSite === false }]);
    toast(`${d.showOnSite === false ? "Ditampilkan" : "Disembunyikan"}: ${d.name ?? d.title?.en}. Terbitkan untuk menayangkan.`);
  }

  return (
    <>
      <div className="secthead">
        <div><h2 className="disp">{kind === "product" ? "Shop" : "Work"}</h2><span className="muted">{kind === "product" ? "Ilustrasi premade & limited" : "Karya custom / pesanan"}</span></div>
        {desktop ? <button type="button" className="btn line" onClick={onNew}><I n="plus" />Tambah</button> : null}
      </div>
      <p className="muted small" style={{ margin: "0 0 8px" }}>Urutan di sini = urutan di website. {desktop ? "Seret baris untuk mengurutkan." : "Pakai panah untuk mengurutkan."}</p>
      {list.map((r, i) => {
        const d = cur(r);
        const name = kind === "product" ? d.name : d.title?.en || d.title?.id;
        return (
          <div key={r.id} className={"row" + (d.showOnSite === false || d.isPlaceholder || d.real === false ? " off" : "") + (over === r.id ? " over" : "")}
            draggable={desktop}
            onDragStart={() => setDrag(r.id)}
            onDragOver={(e) => { e.preventDefault(); setOver(r.id); }}
            onDragLeave={() => setOver(null)}
            onDrop={() => drop(r.id)}>
            <span className="grip" aria-hidden="true"><I n="grip" /></span>
            {d.image ? <img className="th" src={imgSrc(d.image, 480)} alt="" /> : <span className="th" />}
            <div className="meta">
              <div className="no">{kind === "product" ? `#${d.no ?? ""}` : `${d.id ?? ""} · ${({ mascot: "Maskot", brand: "Brand", lettering: "Lettering", merch: "Merch" } as any)[d.category] ?? ""}`}</div>
              <button type="button" className="nm" onClick={() => onOpen(r.id)}>{name || "(tanpa nama)"}</button>
              <div>{chips(r)}</div>
            </div>
            <Switch on={d.showOnSite !== false} label={`Tampil di website: ${name}`} onChange={() => toggle(r)} />
            <div className="ord">
              <button type="button" className="ib" aria-label={`Naikkan ${name}`} disabled={!i} onClick={() => move(i, -1)}><I n="up" /></button>
              <button type="button" className="ib" aria-label={`Turunkan ${name}`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><I n="down" /></button>
            </div>
          </div>
        );
      })}
    </>
  );
}

export function newItem(kind: Kind, rows: Row[]): Edit {
  if (kind === "product") {
    const max = Math.max(0, ...rows.filter((r) => r.type === "product").map((r) => parseInt(String(cur(r).no ?? "0"), 10) || 0));
    const no = String(max + 1).padStart(3, "0");
    return { kind, id: uid("product"), isNew: true, doc: { _id: "", _type: "product", no, name: "", kind: "premade", showOnSite: true, sold: false, description: { en: "", id: "" }, tone: "" } };
  }
  const max = Math.max(1, ...rows.filter((r) => r.type === "project").map((r) => parseInt(String(cur(r).id ?? "0"), 10) || 0));
  return { kind, id: uid("project"), isNew: true, doc: { _id: "", _type: "project", id: String(max + 1).padStart(2, "0"), title: { en: "", id: "" }, category: "mascot", showOnSite: true, real: true, tone: "" } };
}

export function ItemEditor({ edit, onClose }: { edit: NonNullable<Edit>; onClose: () => void }) {
  const { rows, save, api, reload, toast } = useAdmin();
  const row = rows.find((r) => r.id === edit.id);
  const [d, setD] = useState<Doc>(() => structuredClone(row ? cur(row) : { ...edit.doc!, _id: edit.id }));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const product = d._type === "product";

  async function submit() {
    const name = product ? d.name?.trim() : d.title?.en?.trim() || d.title?.id?.trim();
    if (!name) return setErr("Isi nama dulu.");
    if (!d.image) return setErr("Tambahkan foto utama dulu.");
    const taken = rows.some((r) => r.id !== edit.id && r.type === d._type && cur(r).slug?.current && cur(r).slug.current === (d.slug?.current || slugify(name)));
    const slug = d.slug?.current || slugify(name) + (taken ? `-${(product ? d.no : d.id) ?? ""}` : "");
    setBusy(true);
    try {
      await save([{ ...d, ...(product ? { name: d.name.trim().toUpperCase() } : {}), slug: { _type: "slug", current: slug } }]);
      toast("Tersimpan sebagai draft. Tekan Terbitkan untuk menayangkan.");
      onClose();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  async function remove() {
    setBusy(true);
    try {
      if (row) await api("/api/admin/delete", { id: edit.id });
      await reload();
      toast("Dihapus.");
      onClose();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  return (
    <div className={busy ? "busy" : ""}>
      <div className="sh-h">
        <h2 className="disp">{edit.isNew ? (product ? "Ilustrasi baru" : "Karya baru") : "Ubah"}</h2>
        <button type="button" className="ib" aria-label="Tutup" onClick={onClose}><I n="x" /></button>
      </div>
      <ImageField label="Foto utama" value={d.image as Img} onChange={(v) => set("image", v)} hint="Kartu di website dipotong mengikuti titik fokus." />
      {product ? (
        <>
          <Text label="Nama" value={d.name} placeholder="mis. Golf to Golf" onChange={(v) => set("name", v)} />
          <div className="row2">
            <Text label="Nomor" value={d.no} inputMode="numeric" onChange={(v) => set("no", v.replace(/\D/g, "").slice(0, 4))} />
            <div className="field"><span className="lbl">Jenis</span><Seg label="Jenis" value={d.kind === "limited" ? "limited" : "premade"} options={[["premade", "Premade"], ["limited", "Limited"]]} onChange={(v) => set("kind", v)} /></div>
          </div>
          <L10n label="Deskripsi" long value={d.description} onChange={(v) => set("description", v)} hint="Tanpa harga: pembeli bertanya lewat WhatsApp atau email." />
          <SwitchRow title="Tampil di website" hint="Matikan untuk menyimpan tanpa menayangkan." on={d.showOnSite !== false} onChange={(v) => set("showOnSite", v)} />
          <SwitchRow title="Sudah terjual" hint="Tetap tampil dengan cap SOLD." on={!!d.sold} onChange={(v) => set("sold", v)} />
        </>
      ) : (
        <>
          <L10n label="Judul" value={d.title} onChange={(v) => set("title", v)} />
          <div className="field"><span className="lbl">Kategori</span><Seg label="Kategori" value={d.category ?? "mascot"} options={[["mascot", "Maskot"], ["brand", "Brand"], ["lettering", "Lettering"], ["merch", "Merch"]]} onChange={(v) => set("category", v)} /></div>
          <L10n label="Klien" value={d.client} onChange={(v) => set("client", v)} />
          <L10n label="Layanan" value={d.services} onChange={(v) => set("services", v)} />
          <div className="row2">
            <Text label="Tahun" value={d.year?.en} onChange={(v) => set("year", { en: v, id: v })} />
            <Text label="Urutan cadangan" value={d.id} inputMode="numeric" onChange={(v) => set("id", v.replace(/\D/g, "").slice(0, 3))} />
          </div>
          <L10n label="Deskripsi" long value={d.description} onChange={(v) => set("description", v)} />
          <SwitchRow title="Tampil di website" on={d.showOnSite !== false} onChange={(v) => set("showOnSite", v)} />
          {d.unconfirmed !== undefined ? <SwitchRow title="Sudah dicek, benar karya klien" hint="Yang belum dicek tidak tampil di website." on={d.unconfirmed !== true} onChange={(v) => set("unconfirmed", !v)} /> : null}
        </>
      )}
      <Gallery label="Galeri" value={d.gallery} onChange={(v) => set("gallery", v)} />
      <Text label="Alamat halaman" value={d.slug?.current} placeholder={slugify(product ? d.name ?? "" : d.title?.en ?? "")} hint={`kineticstudiow.com/${product ? "shop" : "work"}/${d.slug?.current || slugify(product ? d.name ?? "" : d.title?.en ?? "") || "..."}`} onChange={(v) => set("slug", { _type: "slug", current: slugify(v) })} />
      {d.sources?.length || d.igUrl ? (
        <p className="muted small">Dari Instagram: {[...(d.sources ?? []), ...(d.igUrl ? [d.igUrl] : [])].map((u: string) => <a key={u} href={u} target="_blank" rel="noopener" style={{ marginRight: 8 }}>{u.replace(/^https:\/\/www\.instagram\.com/, "")}</a>)}{d.sourceNote ? <><br />{d.sourceNote}</> : null}</p>
      ) : null}
      {err ? <p className="err" role="alert">{err}</p> : null}
      {ask ? <Confirm text={row?.published ? "Hapus dari website dan admin? Tidak bisa dibatalkan." : "Hapus draft ini?"} onYes={remove} onNo={() => setAsk(false)} /> : (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={submit}><I n="check" />Simpan draft</button>
          {!edit.isNew ? <button type="button" className="btn line" onClick={() => setAsk(true)}><I n="trash" />Hapus</button> : null}
        </div>
      )}
    </div>
  );
}
