"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { I, L10n, Text, cur, useAdmin, type Doc } from "./shared";

const KINDS: [string, string, string][] = [
  ["general", "Chat umum", ""],
  ["order", "Tanya ilustrasi premade", "{no} {name}"],
  ["ask", "Pertanyaan soal ilustrasi", "{no} {name}"],
  ["project", "Dari halaman karya", "{project}"],
  ["custom", "Form pesan custom", "{name} {brand} {business} {services} {style} {usage} {budget} {deadline} {notes}"],
];

export function ContactView() {
  const { rows, save, toast } = useAdmin();
  const row = rows.find((r) => r.id === "settings");
  const [d, setD] = useState<Doc>(() => structuredClone(row ? cur(row) : { _id: "settings", _type: "settings" }));
  const [err, setErr] = useState("");
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  async function submit() {
    if (!/^\d{8,15}$/.test(String(d.waNumber ?? ""))) return setErr("Nomor WhatsApp: angka saja, format internasional (mis. 628...).");
    if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return setErr("Email tidak valid.");
    setErr("");
    await save([d]);
    toast("Kontak tersimpan. Terbitkan untuk menayangkan.");
  }
  return (
    <>
      <div className="secthead"><div><h2 className="disp">Kontak</h2><span className="muted">WhatsApp &amp; email</span></div></div>
      <Text label="Nomor WhatsApp" inputMode="numeric" value={d.waNumber} placeholder="628xxxxxxxxxx" hint="Tidak pernah ditulis di website; hanya dipakai tombol WhatsApp." onChange={(v) => set("waNumber", v.replace(/\D/g, ""))} />
      <Text label="Email" type="email" inputMode="email" value={d.email} placeholder="hello@kineticstudiow.com" hint="Tampil di footer dan halaman Tentang; tombol Email memakai alamat ini." onChange={(v) => set("email", v.trim())} />
      <details className="copyg">
        <summary>Template pesan WhatsApp &amp; email</summary>
        <div>
          <p className="muted small">Kata di dalam {"{kurung kurawal}"} diisi otomatis. Jangan tulis harga: website tidak menampilkan harga.</p>
          {KINDS.map(([k, label, vars]) => (
            <L10n key={k} long label={label} value={d.templates?.[k]} hint={vars ? `Diisi otomatis: ${vars}` : undefined} onChange={(v) => set("templates", { ...(d.templates ?? {}), [k]: v })} />
          ))}
        </div>
      </details>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <button type="button" className="btn" onClick={submit}><I n="check" />Simpan kontak</button>
    </>
  );
}
