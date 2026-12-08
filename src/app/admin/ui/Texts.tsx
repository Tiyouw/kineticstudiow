"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { I, Seg, cur, useAdmin } from "./shared";

const PRICE = /(\bRp\.?\s?\d)|(\$\s?\d)|(\b(IDR|USD)\s?\d)|(\{price\})/i;
const human = (k: string) => k.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
let n = 0;
const k = () => `k${Date.now().toString(36)}${(n++).toString(36)}`;

/**
 * Every text of the site, in the shape the site reads: { field: { en, id } }, lists as { en: [...], id: [...] },
 * groups nested. An empty field falls back to the text in code (shown as the placeholder).
 */
export function TextsView() {
  const { rows, copyTitles } = useAdmin();
  const [open, setOpen] = useState<string | null>(null);
  if (open) return <CopyEditor name={open} onClose={() => setOpen(null)} />;
  return (
    <>
      <div className="secthead"><div><h2 className="disp">Teks halaman</h2><span className="muted">English &amp; Indonesia</span></div></div>
      <p className="muted small">Kolom yang dikosongkan memakai teks bawaan (terlihat samar di kolomnya).</p>
      {Object.entries(copyTitles).map(([key, title]) => {
        const r = rows.find((x) => x.id === `copy_${key}`);
        return (
          <div key={key} className="row">
            <div className="meta"><button type="button" className="nm" onClick={() => setOpen(key)}>{title}</button>
              <div>{r?.draft ? <span className="chip draft">{r.published ? "Diubah" : "Belum terbit"}</span> : null}</div></div>
            <span className="muted"><I n="next" /></span>
          </div>
        );
      })}
    </>
  );
}

function CopyEditor({ name, onClose }: { name: string; onClose: () => void }) {
  const { rows, dicts, copyTitles, save, toast } = useAdmin();
  const row = rows.find((r) => r.id === `copy_${name}`);
  const [doc, setDoc] = useState<any>(() => structuredClone(row ? cur(row) : { _id: `copy_${name}`, _type: `copy_${name}` }));
  const [lang, setLang] = useState<"en" | "id">("id");
  const dict = dicts[name];
  const priced = PRICE.test(JSON.stringify(Object.fromEntries(Object.entries(doc).filter(([x]) => !x.startsWith("_")))));
  async function submit() {
    await save([doc]);
    toast("Teks tersimpan. Terbitkan untuk menayangkan.");
    onClose();
  }
  return (
    <>
      <div className="sh-h"><button type="button" className="ib" aria-label="Kembali" onClick={onClose}><I n="back" /></button><h2 className="disp">{copyTitles[name]}</h2></div>
      <div style={{ position: "sticky", top: -12, background: "var(--paper)", padding: "8px 0", zIndex: 2 }}>
        <Seg label="Bahasa" value={lang} options={[["id", "Indonesia"], ["en", "English"]]} onChange={setLang} />
      </div>
      {Object.keys(dict.en).map((f) => (
        <Node key={f} label={human(f)} en={dict.en[f]} id={dict.id[f]} lang={lang} value={doc[f]} onChange={(v) => setDoc((d: any) => ({ ...d, [f]: v }))} />
      ))}
      {priced ? <p className="err">Ada teks dengan harga. Website tidak menampilkan harga: teks itu diganti teks bawaan.</p> : null}
      <div style={{ position: "sticky", bottom: 0, background: "var(--paper)", padding: "12px 0" }}>
        <button type="button" className="btn" onClick={submit}><I n="check" />Simpan teks</button>
      </div>
    </>
  );
}

/** One field of a dictionary: text, list or group. `value` is the CMS value at this place. */
function Node({ label, en, id, lang, value, onChange }: { label: string; en: any; id: any; lang: "en" | "id"; value: any; onChange: (v: any) => void }) {
  const base = lang === "en" ? en : id;
  if (typeof en === "string") {
    const v = value?.[lang] ?? "";
    const long = en.length > 70 || en.includes("\n");
    const props = { value: v, placeholder: String(base ?? ""), "aria-label": label, onChange: (e: any) => onChange({ en: value?.en ?? "", id: value?.id ?? "", [lang]: e.target.value }) };
    return (
      <label className="field">
        <span className="lbl">{label}</span>
        {long ? <textarea {...props} /> : <input {...props} />}
        {/\{\w+\}/.test(en) ? <span className="hint">Biarkan kata di dalam {"{kurung kurawal}"} apa adanya.</span> : null}
      </label>
    );
  }
  if (Array.isArray(en)) {
    // a list is edited whole, per language; an untouched list starts from the code's list
    const list: any[] = Array.isArray(value?.[lang]) && value[lang].length ? value[lang] : structuredClone((base as any[]) ?? []);
    const put = (l: any[]) => onChange({ ...(value ?? {}), en: value?.en ?? [], id: value?.id ?? [], [lang]: l });
    const sample = en[0];
    return (
      <details className="copyg">
        <summary>{label} <span className="muted small">({list.length})</span></summary>
        <div>
          {list.map((it, i) => (
            <div key={it?._key ?? i} style={{ borderBottom: "1px solid rgba(28,60,109,.18)", padding: "8px 0" }}>
              {typeof sample === "object" && sample ? (
                Object.keys(Object.assign({}, ...en, ...(Array.isArray(id) ? id : []))).filter((x) => !x.startsWith("_") && x !== "key").map((f) => {
                  const long = String(sample[f] ?? "").length > 70;
                  const props = { value: it?.[f] ?? "", "aria-label": `${label} ${i + 1}: ${human(f)}`, onChange: (e: any) => { const l = [...list]; l[i] = { ...(l[i] ?? {}), _key: l[i]?._key ?? k(), [f]: e.target.value }; put(l); } };
                  return <label key={f} className="field"><span className="lbl">{human(f)}</span>{long ? <textarea {...props} /> : <input {...props} />}</label>;
                })
              ) : (
                <input className="field" style={{ width: "100%", minHeight: 44, padding: 12, border: "2px solid var(--ink)", background: "var(--chalk)" }} aria-label={`${label} ${i + 1}`} value={it ?? ""} onChange={(e) => { const l = [...list]; l[i] = e.target.value; put(l); }} />
              )}
              <button type="button" className="btn line sm" onClick={() => put(list.filter((_, j) => j !== i))}><I n="trash" />Hapus baris</button>
            </div>
          ))}
          <button type="button" className="btn line sm" style={{ marginTop: 8 }} onClick={() => put([...list, typeof sample === "object" && sample ? { _key: k() } : ""])}><I n="plus" />Tambah baris</button>
        </div>
      </details>
    );
  }
  if (en && typeof en === "object") {
    return (
      <details className="copyg">
        <summary>{label}</summary>
        <div>
          {Object.keys(en).map((f) => (
            <Node key={f} label={human(f)} en={en[f]} id={id?.[f]} lang={lang} value={value?.[f]} onChange={(v) => onChange({ ...(value ?? {}), [f]: v })} />
          ))}
        </div>
      </details>
    );
  }
  return null;
}
