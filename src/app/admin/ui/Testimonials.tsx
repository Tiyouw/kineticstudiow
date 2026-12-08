"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Confirm, I, L10n, SwitchRow, cur, uid, useAdmin, type Doc } from "./shared";

export function TestimonialsView() {
  const { rows, save, api, reload, toast } = useAdmin();
  const list = rows.filter((r) => r.type === "testimonial").sort((a, b) => Number(cur(a).order ?? 0) - Number(cur(b).order ?? 0));
  const [open, setOpen] = useState<Doc | null>(null);
  const [ask, setAsk] = useState(false);
  async function submit() {
    await save([open!]);
    toast("Tersimpan. Terbitkan untuk menayangkan.");
    setOpen(null);
  }
  async function remove() {
    await api("/api/admin/delete", { id: open!._id });
    await reload();
    setOpen(null);
    setAsk(false);
  }
  if (open) {
    const set = (k: string, v: unknown) => setOpen((x) => ({ ...x!, [k]: v }));
    return (
      <>
        <div className="sh-h"><h2 className="disp">Testimoni</h2><button type="button" className="ib" aria-label="Tutup" onClick={() => setOpen(null)}><I n="x" /></button></div>
        <L10n label="Kutipan" long value={open.quote} onChange={(v) => set("quote", v)} />
        <L10n label="Nama dan keterangan" value={open.who} onChange={(v) => set("who", v)} />
        <SwitchRow title="Masih placeholder" hint="Placeholder tidak tampil di website." on={!!open.isPlaceholder} onChange={(v) => set("isPlaceholder", v)} />
        {ask ? <Confirm text="Hapus testimoni ini?" onYes={remove} onNo={() => setAsk(false)} /> : (
          <div style={{ display: "flex", gap: 12 }}><button type="button" className="btn" onClick={submit}><I n="check" />Simpan</button><button type="button" className="btn line" onClick={() => setAsk(true)}><I n="trash" />Hapus</button></div>
        )}
      </>
    );
  }
  return (
    <>
      <div className="secthead"><div><h2 className="disp">Testimoni</h2><span className="muted">Kutipan klien di beranda</span></div>
        <button type="button" className="btn line sm" onClick={() => setOpen({ _id: uid("testimonial"), _type: "testimonial", quote: { en: "", id: "" }, who: { en: "", id: "" }, order: list.length + 1, isPlaceholder: false })}><I n="plus" />Tambah</button></div>
      {list.length ? list.map((r) => {
        const d = cur(r);
        return (
          <div key={r.id} className={"row" + (d.isPlaceholder ? " off" : "")}>
            <div className="meta"><button type="button" className="nm" onClick={() => setOpen(structuredClone(d))}>{d.who?.id || d.who?.en || "(tanpa nama)"}</button>
              <div className="muted small">{d.quote?.id || d.quote?.en}</div>
              <div>{d.isPlaceholder ? <span className="chip hid">Placeholder (tidak tampil)</span> : null}{r.draft ? <span className="chip draft">{r.published ? "Diubah" : "Belum terbit"}</span> : null}</div></div>
          </div>
        );
      }) : <p className="muted">Belum ada testimoni.</p>}
    </>
  );
}
