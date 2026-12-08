"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Confirm, I, ImageField, Seg, SwitchRow, Text, cur, uid, useAdmin, type Doc, type Img } from "./shared";
import { saveOrder, useOrdered } from "./Catalog";

/** The six seeded made-up names: kept in the store (never deleted without the owner), never on the site. */
const SEED = ["clientMark-1", "clientMark-2", "clientMark-3", "clientMark-4", "clientMark-5", "clientMark-6"];
const STYLE: Record<number, React.CSSProperties> = {
  1: { fontFamily: "var(--display)", textTransform: "uppercase", border: "2px solid currentColor", borderRadius: 999, padding: "4px 12px" },
  2: { fontWeight: 700, fontStyle: "italic", borderBottom: "2px solid #F09A8E" },
  3: { fontFamily: "var(--display)", letterSpacing: ".2em", textTransform: "uppercase", borderTop: "3px double currentColor", borderBottom: "3px double currentColor", padding: "2px 0" },
  4: { fontWeight: 800, letterSpacing: "-.04em", textTransform: "lowercase" },
  5: { fontFamily: "var(--display)", textTransform: "uppercase", background: "var(--chalk)", color: "var(--ink)", padding: "2px 8px", transform: "rotate(-4deg)", display: "inline-block" },
  6: { fontFamily: "var(--display)", textTransform: "uppercase", letterSpacing: ".04em" },
};

export function ClientsView({ onOpen }: { onOpen: (id: string) => void }) {
  const { rows, save, api, reload, toast } = useAdmin();
  const list = useOrdered("clientMark", rows);
  const queue = list.filter((r) => cur(r).unconfirmed === true);
  const [ask, setAsk] = useState(false);
  const c = queue[0] ? cur(queue[0]) : null;

  async function yes() {
    await save([{ ...c!, unconfirmed: false }]);
    toast(`${c!.name} dicek. Terbitkan untuk menayangkan.`);
  }
  async function notClient() {
    setAsk(false);
    await api("/api/admin/delete", { id: c!._id });
    await reload();
    toast(`${c!.name} dihapus.`);
  }
  async function move(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const ids = list.map((r) => r.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await saveOrder("clientMark", ids, save);
  }
  async function add() {
    const id = uid("clientMark");
    await save([{ _id: id, _type: "clientMark", name: "Klien baru", variant: 1, unconfirmed: false }]);
    onOpen(id);
  }

  return (
    <>
      <div className="secthead"><div><h2 className="disp">Klien</h2><span className="muted">Strip &quot;Worked with&quot;</span></div><button type="button" className="btn line sm" onClick={add}><I n="plus" />Tambah</button></div>
      {c ? (
        <div className="rev">
          <div className="lbl">Cek klien · {list.filter((r) => cur(r).unconfirmed !== true && !SEED.includes(r.id)).length + 1} dari {list.filter((r) => !SEED.includes(r.id)).length}</div>
          <span className="muted small">Dari post Instagram Kinetic</span>
          <div className="big">{c.name}</div>
          {c.sources?.[0] ? <a className="small" href={c.sources[0]} target="_blank" rel="noopener">Lihat post sumber</a> : null}
          {c.sourceNote ? <p className="muted small" style={{ margin: "4px 0 0" }}>{c.sourceNote}</p> : null}
          <p style={{ margin: "12px 0 0", fontWeight: 700 }}>Benar ini klien Kinetic?</p>
          {ask ? <Confirm text={`Hapus ${c.name} dari daftar klien?`} onYes={notClient} onNo={() => setAsk(false)} /> : (
            <div className="acts">
              <button type="button" className="btn" onClick={yes}><I n="check" />Ya, tampilkan</button>
              <button type="button" className="btn line" onClick={() => onOpen(c._id)}>Ubah nama / tambah logo</button>
              <button type="button" className="btn line" onClick={() => setAsk(true)}><I n="trash" />Bukan klien</button>
            </div>
          )}
        </div>
      ) : <p className="muted">Semua klien sudah dicek.</p>}
      <p className="muted small">Hanya klien yang sudah dicek yang tampil di website. Urutan di sini = urutan di strip.</p>
      {list.map((r, i) => {
        const d = cur(r);
        const seed = SEED.includes(r.id);
        return (
          <div key={r.id} className={"row" + (seed ? " off" : "")}>
            <div className="meta">
              <button type="button" className="nm" onClick={() => onOpen(r.id)}>{d.name}</button>
              <div>
                {seed ? <span className="chip hid">Placeholder (tidak tampil)</span> : d.unconfirmed ? <span className="chip warn">Belum dicek</span> : <span className="chip ok">Dicek</span>}
                {d.logo ? <span className="chip">Logo</span> : null}
                {!r.published ? <span className="chip draft">Belum terbit</span> : r.draft ? <span className="chip draft">Diubah</span> : null}
              </div>
            </div>
            <div className="ord">
              <button type="button" className="ib" aria-label={`Naikkan ${d.name}`} disabled={!i} onClick={() => move(i, -1)}><I n="up" /></button>
              <button type="button" className="ib" aria-label={`Turunkan ${d.name}`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><I n="down" /></button>
            </div>
          </div>
        );
      })}
    </>
  );
}

export function ClientEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const { rows, save, api, reload, toast } = useAdmin();
  const row = rows.find((r) => r.id === id);
  const [d, setD] = useState<Doc>(() => structuredClone(row ? cur(row) : { _id: id, _type: "clientMark", name: "", variant: 1 }));
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  async function submit() {
    if (!d.name?.trim()) return setErr("Isi nama klien.");
    await save([{ ...d, name: d.name.trim() }]);
    toast("Tersimpan. Terbitkan untuk menayangkan.");
    onClose();
  }
  async function remove() {
    await api("/api/admin/delete", { id });
    await reload();
    toast("Dihapus.");
    onClose();
  }
  return (
    <div>
      <div className="sh-h"><h2 className="disp">Klien</h2><button type="button" className="ib" aria-label="Tutup" onClick={onClose}><I n="x" /></button></div>
      <Text label="Nama klien" value={d.name} onChange={(v) => set("name", v)} />
      <div className="field">
        <span className="lbl">Gaya tulisan di strip</span>
        <Seg label="Gaya tulisan" value={Number(d.variant) || 1} options={[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)] as [number, string])} onChange={(v) => set("variant", v)} />
        <div className="mkp" aria-hidden="true"><span style={{ ...STYLE[Number(d.variant) || 1], fontSize: 20 }}>{d.name || "Nama klien"}</span></div>
      </div>
      <ImageField label="Logo (opsional)" wide focus={false} value={d.logo as Img} onChange={(v) => set("logo", v)} hint="Tanpa logo, nama ditulis dengan gaya di atas. Logo tampil putih di strip." />
      <SwitchRow title="Sudah dicek, benar klien" hint="Hanya klien yang dicek yang tampil di website." on={d.unconfirmed !== true} onChange={(v) => set("unconfirmed", !v)} />
      {d.sources?.length ? <p className="muted small">Sumber: {d.sources.map((u: string) => <a key={u} href={u} target="_blank" rel="noopener" style={{ marginRight: 8 }}>{u.replace(/^https:\/\/www\.instagram\.com/, "")}</a>)}{d.sourceNote ? <><br />{d.sourceNote}</> : null}</p> : null}
      {err ? <p className="err" role="alert">{err}</p> : null}
      {ask ? <Confirm text="Hapus klien ini?" onYes={remove} onNo={() => setAsk(false)} /> : (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={submit}><I n="check" />Simpan</button>
          <button type="button" className="btn line" onClick={() => setAsk(true)}><I n="trash" />Hapus</button>
        </div>
      )}
    </div>
  );
}
