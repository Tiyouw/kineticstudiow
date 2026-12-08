"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { Confirm, Gallery, I, ImageField, Seg, SwitchRow, Text, cur, imgSrc, slugify, uid, useAdmin, type Doc, type Row } from "./shared";
import RichEditor from "./RichEditor";
import { shareLinks, THREADS_LIMIT } from "@/cms/share";

type Stage = "idea" | "draft" | "ready" | "scheduled" | "live";
const STAGE: Record<Stage, { label: string; color: string }> = {
  idea: { label: "Ide", color: "#9b7fd4" }, draft: { label: "Draf", color: "#8690a0" }, ready: { label: "Siap", color: "#3b82c4" },
  scheduled: { label: "Terjadwal", color: "#d9a520" }, live: { label: "Terbit", color: "#3aa76d" },
};
const STAGES: Stage[] = ["idea", "draft", "ready", "scheduled", "live"];
const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const SITE = "https://www.kineticstudiow.com";

type Item = { id: string; row: Row; doc: Doc; title: string; stage: Stage; date?: Date; short: boolean; promo: boolean; threads: number; shared: number };

function items(rows: Row[]): Item[] {
  const now = Date.now();
  return rows.filter((r) => r.type === "post").map((r) => {
    const d = cur(r);
    const pubAt = r.published?.publishedAt ? new Date(r.published.publishedAt).getTime() : 0;
    const stage: Stage = r.published ? (pubAt > now ? "scheduled" : "live") : d.stage === "idea" ? "idea" : d.stage === "ready" ? "ready" : "draft";
    return {
      id: r.id, row: r, doc: d, stage, title: d.title?.en?.trim() || "(tanpa judul)",
      date: d.publishedAt && stage !== "idea" ? new Date(d.publishedAt) : undefined,
      short: d.kind === "short", promo: !!d.promoFor?._ref,
      threads: d.threadsAccounts?.length ?? 0, shared: (r.published?.social?.threads ?? []).filter((t: any) => t.id).length,
    };
  });
}
const fmtDay = (d: Date) => d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
const fmtTime = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const fmtFull = (d: Date) => d.toLocaleString("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const toLocal = (d: Date) => { const p = (x: number) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

type Slot = { _key?: string; day: number; time: string };
function slotsOn(day: Date, slots: Slot[]) {
  return slots.filter((s) => s.day === day.getDay()).map((s) => { const [h, m] = s.time.split(":").map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); }).sort((a, b) => a.getTime() - b.getTime());
}
function nextFreeSlot(slots: Slot[], all: Item[], ignore?: string) {
  if (!slots.length) return undefined;
  const taken = new Set(all.filter((i) => i.id !== ignore && i.date && i.stage !== "idea").map((i) => i.date!.getTime()));
  const soon = Date.now() + 15 * 60_000;
  const d = new Date();
  for (let i = 0; i < 120; i++) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    for (const t of slotsOn(day, slots)) if (t.getTime() >= soon && !taken.has(t.getTime())) return t;
  }
  return undefined;
}

export function JournalView() {
  const { rows, api, reload, toast, save } = useAdmin();
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "board" | "cal">("list");
  const [adding, setAdding] = useState<{ at?: Date } | null>(null);
  const [slotsOpen, setSlotsOpen] = useState(false);
  const all = useMemo(() => items(rows), [rows]);
  const slots: Slot[] = cur(rows.find((r) => r.id === "agendaSettings") ?? ({ published: { slots: [] } } as any))?.slots ?? [];

  async function agenda(body: any, ok: string) {
    try { await api("/api/admin/agenda", body); await reload(); toast(ok); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
  }
  async function act(a: string, it: Item) {
    if (a === "open") return setOpen(it.id);
    if (a === "idea" || a === "draft" || a === "ready") return agenda({ action: "stage", id: it.id, stage: a }, `Dipindah ke ${STAGE[a as Stage].label}.`);
    if (a === "queue") {
      const at = nextFreeSlot(slots, all, it.id);
      if (!at) return toast("Tidak ada slot kosong. Atur slot dulu.");
      return agenda({ action: it.row.published ? "date" : "publishAt", id: it.id, at: at.toISOString() }, `Dijadwalkan ${fmtDay(at)} ${fmtTime(at)}.`);
    }
    if (a === "now") {
      if (!window.confirm(`Terbitkan "${it.title}" sekarang?`)) return;
      return agenda({ action: it.row.published && !it.row.draft ? "date" : "publishAt", id: it.id, at: new Date().toISOString() }, "Terbit. Tampil di situs dalam beberapa detik.");
    }
    if (a === "schedule" || a === "date") {
      const s = window.prompt("Tanggal & jam (YYYY-MM-DD HH:MM)", toLocal(it.date ?? new Date(Date.now() + 86_400_000)).replace("T", " "));
      if (!s) return;
      const at = new Date(s.replace(" ", "T"));
      if (isNaN(at.getTime())) return toast("Tanggal tidak dikenali.");
      return agenda({ action: a === "schedule" ? "publishAt" : "date", id: it.id, at: at.toISOString() }, a === "schedule" ? `Dijadwalkan ${fmtDay(at)} ${fmtTime(at)}.` : "Tanggal disimpan.");
    }
  }

  if (open) return <PostEditor id={open} onClose={() => setOpen(null)} slots={slots} all={all} />;
  if (slotsOpen) return <SlotsEditor slots={slots} onClose={() => setSlotsOpen(false)} />;
  if (adding) return <QuickAdd at={adding.at} onClose={() => setAdding(null)} onCreated={(id, openIt) => { setAdding(null); if (openIt) setOpen(id); }} />;

  const card = (it: Item) => (
    <div key={it.id} className="card">
      {it.doc.cover ? <img src={imgSrc(it.doc.cover, 480)} alt="" /> : <span style={{ width: 44, height: 58, border: "2px dashed var(--ink)", flex: "none" }} />}
      <button type="button" className="t" style={{ background: "none", border: 0, textAlign: "left", padding: 0 }} onClick={() => setOpen(it.id)}>
        {it.short ? "[Threads] " : ""}{it.title}
        <div className="d">{it.date ? fmtFull(it.date) : "Belum diberi tanggal"} · {STAGE[it.stage].label}{it.threads ? ` · Threads ${it.shared}/${it.threads}` : ""}{it.promo ? " · promo" : ""}{it.row.published && it.row.draft ? " · ada perubahan" : ""}</div>
      </button>
      <select aria-label={`Aksi untuk ${it.title}`} value="" onChange={(e) => e.target.value && act(e.target.value, it)} style={{ minHeight: 40, border: "2px solid var(--ink)", background: "var(--chalk)", maxWidth: 120 }}>
        <option value="">Aksi...</option>
        <option value="open">Buka</option>
        {!it.row.published ? <><option value="idea">Pindah ke Ide</option><option value="draft">Pindah ke Draf</option><option value="ready">Pindah ke Siap</option></> : null}
        {slots.length ? <option value="queue">Antre ke slot berikutnya</option> : null}
        {!it.row.published || it.row.draft ? <option value="schedule">Jadwalkan...</option> : <option value="date">Ubah tanggal...</option>}
        <option value="now">Terbitkan sekarang</option>
      </select>
    </div>
  );

  const now = Date.now();
  const upcoming = all.filter((i) => i.date && i.stage !== "idea" && i.date.getTime() >= now - 3600_000 && i.stage !== "live");
  const late = all.filter((i) => i.date && !i.row.published && i.stage !== "idea" && i.date.getTime() < now);
  const in14 = upcoming.filter((i) => i.date!.getTime() < now + 14 * 86_400_000 && !late.includes(i));
  const later = upcoming.filter((i) => i.date!.getTime() >= now + 14 * 86_400_000);
  const undated = all.filter((i) => !i.date && i.stage !== "idea");
  const ideas = all.filter((i) => i.stage === "idea");
  const recent = all.filter((i) => i.stage === "live").sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)).slice(0, 8);
  const days = Array.from({ length: 14 }, (_, i) => new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + i));

  return (
    <>
      <div className="secthead">
        <div><h2 className="disp">Journal &amp; Agenda</h2><span className="muted">Tulisan di situs dan post Threads</span></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn line sm" onClick={() => setSlotsOpen(true)}>{slots.length ? `Slot (${slots.length})` : "Atur slot"}</button>
          <button type="button" className="btn sm" onClick={() => setAdding({})}><I n="plus" />Tambah</button>
        </div>
      </div>
      <div style={{ margin: "0 0 12px" }}><Seg label="Tampilan" value={view} options={[["list", "Daftar"], ["board", "Kanban"], ["cal", "Kalender"]]} onChange={setView} /></div>
      {view === "list" ? (
        <>
          {late.length ? <Sec title={`Lewat tanggal, belum terbit (${late.length})`}>{late.map(card)}</Sec> : null}
          <Sec title="14 hari ke depan">
            {days.map((d) => {
              const its = in14.filter((i) => dayKey(i.date!) === dayKey(d));
              const taken = new Set(its.map((i) => i.date!.getTime()));
              const free = slotsOn(d, slots).filter((t) => !taken.has(t.getTime()) && t.getTime() > now);
              if (!its.length && !free.length) return null;
              return (
                <div key={dayKey(d)} style={{ margin: "0 0 8px" }}>
                  <div className="lbl" style={{ margin: "8px 0 4px" }}>{fmtDay(d)}</div>
                  {its.map(card)}
                  {free.map((t) => <button key={t.getTime()} type="button" className="btn line sm" style={{ margin: "0 8px 8px 0" }} onClick={() => setAdding({ at: t })}>Slot kosong {fmtTime(t)} · isi</button>)}
                </div>
              );
            })}
            {!in14.length && !slots.length ? <p className="muted small">Belum ada yang terjadwal.</p> : null}
          </Sec>
          {later.length ? <Sec title={`Nanti (${later.length})`}>{later.map(card)}</Sec> : null}
          {undated.length ? <Sec title={`Belum diberi tanggal (${undated.length})`}>{undated.map(card)}</Sec> : null}
          <Sec title={`Ide (${ideas.length})`}>{ideas.map(card)}<button type="button" className="btn line sm" onClick={() => setAdding({})}><I n="plus" />Catat ide</button></Sec>
          {recent.length ? <Sec title="Baru terbit">{recent.map(card)}</Sec> : null}
        </>
      ) : view === "board" ? (
        <div className="cols" style={{ gridTemplateColumns: undefined }}>
          {STAGES.map((s) => (
            <div key={s} className="col">
              <h3><i style={{ background: STAGE[s].color }} />{STAGE[s].label} <span className="muted small">({all.filter((i) => i.stage === s).length})</span></h3>
              {all.filter((i) => i.stage === s).sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0)).map(card)}
            </div>
          ))}
        </div>
      ) : <Calendar all={all} onOpen={setOpen} onAdd={(at) => setAdding({ at })} />}
    </>
  );
}

function Sec({ title, children }: { title: string; children: React.ReactNode }) {
  return <section style={{ margin: "0 0 16px" }}><h3 className="disp" style={{ fontSize: 20, margin: "8px 0" }}>{title}</h3>{children}</section>;
}

function Calendar({ all, onOpen, onAdd }: { all: Item[]; onOpen: (id: string) => void; onAdd: (at: Date) => void }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 8px" }}>
        <button type="button" className="ib" aria-label="Bulan sebelumnya" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><I n="back" /></button>
        <b style={{ flex: 1, textAlign: "center" }}>{month.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</b>
        <button type="button" className="ib" aria-label="Bulan berikutnya" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><I n="next" /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, fontSize: 12 }}>
        {DAYS.map((d) => <div key={d} className="lbl" style={{ textAlign: "center" }}>{d.slice(0, 3)}</div>)}
        {cells.map((d) => {
          const its = all.filter((i) => i.date && dayKey(i.date) === dayKey(d));
          return (
            <div key={dayKey(d)} style={{ minHeight: 64, border: "1px solid rgba(28,60,109,.25)", background: d.getMonth() === month.getMonth() ? "var(--chalk)" : "transparent", padding: 2 }}>
              <button type="button" style={{ border: 0, background: "none", fontWeight: 700, padding: 0 }} aria-label={`Tambah di ${fmtDay(d)}`} onClick={() => onAdd(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0))}>{d.getDate()}</button>
              {its.map((i) => <button key={i.id} type="button" onClick={() => onOpen(i.id)} style={{ display: "block", width: "100%", border: 0, textAlign: "left", fontSize: 11, padding: "1px 2px", marginTop: 2, background: STAGE[i.stage].color, color: "#fff", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{i.title}</button>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function QuickAdd({ at, onClose, onCreated }: { at?: Date; onClose: () => void; onCreated: (id: string, open: boolean) => void }) {
  const { save, threads } = useAdmin();
  const [f, setF] = useState({ title: "", kind: "article", stage: at ? "draft" : "idea", notes: "", caption: "", accounts: [] as string[] });
  async function go(open: boolean) {
    if (!f.title.trim()) return;
    const id = uid("post");
    await save([{
      _id: id, _type: "post", kind: f.kind, stage: f.stage, title: { en: f.title.trim() },
      ...(f.caption.trim() ? { caption: f.caption.trim() } : {}),
      ...(at && f.stage !== "idea" ? { publishedAt: at.toISOString() } : {}),
      ...(f.notes.trim() ? { ideaNotes: f.notes.trim() } : {}),
      ...(f.accounts.length ? { threadsAccounts: f.accounts } : {}),
    }]);
    onCreated(id, open);
  }
  return (
    <>
      <div className="sh-h"><button type="button" className="ib" aria-label="Kembali" onClick={onClose}><I n="back" /></button><h2 className="disp">Tambah{at ? ` · ${fmtDay(at)} ${fmtTime(at)}` : ""}</h2></div>
      <Text label="Judul (English)" value={f.title} onChange={(v) => setF({ ...f, title: v })} />
      <div className="field"><span className="lbl">Jenis</span><Seg label="Jenis" value={f.kind} options={[["article", "Tulisan Journal"], ["short", "Post Threads saja"]]} onChange={(v) => setF({ ...f, kind: v })} /></div>
      <div className="field"><span className="lbl">Tahap</span><Seg label="Tahap" value={f.stage} options={[["idea", "Ide"], ["draft", "Draf"], ["ready", "Siap"]]} onChange={(v) => setF({ ...f, stage: v })} /></div>
      {f.kind === "short" ? <Text label="Caption" long value={f.caption} onChange={(v) => setF({ ...f, caption: v })} /> : <Text label="Catatan ide" long value={f.notes} onChange={(v) => setF({ ...f, notes: v })} />}
      {threads.accounts.length ? <Accounts value={f.accounts} onChange={(a) => setF({ ...f, accounts: a })} /> : null}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button type="button" className="btn" disabled={!f.title.trim()} onClick={() => go(true)}>Simpan &amp; buka</button>
        <button type="button" className="btn line" disabled={!f.title.trim()} onClick={() => go(false)}>Simpan</button>
      </div>
    </>
  );
}

function Accounts({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { threads } = useAdmin();
  return (
    <div className="field">
      <span className="lbl">Kirim ke Threads</span>
      {threads.accounts.map((a) => (
        <label key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44 }}>
          <input type="checkbox" style={{ width: 22, height: 22 }} checked={value.includes(a.id)} onChange={(e) => onChange(e.target.checked ? [...value, a.id] : value.filter((x) => x !== a.id))} />
          @{a.username ?? a.id}{!a.connected ? <span className="chip warn" style={{ marginLeft: 8 }}>tidak tersambung</span> : null}
        </label>
      ))}
      <span className="hint">Saat terbit, post ini otomatis dikirim ke akun yang dicentang (foto, caption, link). Sekali per akun.</span>
    </div>
  );
}

function SlotsEditor({ slots, onClose }: { slots: Slot[]; onClose: () => void }) {
  const { api, reload, toast, save } = useAdmin();
  const [list, setList] = useState<Slot[]>(() => structuredClone(slots));
  async function submit() {
    await save([{ _id: "agendaSettings", _type: "agendaSettings", slots: list.filter((s) => /^\d{2}:\d{2}$/.test(s.time)).map((s) => ({ _key: s._key ?? uid("s"), day: s.day, time: s.time })) }]);
    await api("/api/admin/publish", { ids: ["agendaSettings"] }).catch(() => {});
    await reload();
    toast("Slot disimpan.");
    onClose();
  }
  return (
    <>
      <div className="sh-h"><button type="button" className="ib" aria-label="Kembali" onClick={onClose}><I n="back" /></button><h2 className="disp">Slot posting</h2></div>
      <p className="muted small">Jam-jam tetap untuk posting. &quot;Antre ke slot berikutnya&quot; memakai slot kosong terdekat.</p>
      {list.map((s, i) => (
        <div key={s._key ?? i} style={{ display: "flex", gap: 8, alignItems: "center", margin: "0 0 8px" }}>
          <select aria-label="Hari" value={s.day} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, day: Number(e.target.value) } : x)))} style={{ minHeight: 44, border: "2px solid var(--ink)", background: "var(--chalk)" }}>
            {DAYS.map((d, n) => <option key={d} value={n}>{d}</option>)}
          </select>
          <input aria-label="Jam" type="time" value={s.time} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} style={{ minHeight: 44, border: "2px solid var(--ink)", background: "var(--chalk)", padding: "0 8px" }} />
          <button type="button" className="ib" aria-label="Hapus slot" onClick={() => setList(list.filter((_, j) => j !== i))}><I n="trash" /></button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
        <button type="button" className="btn line" onClick={() => setList([...list, { day: 1, time: "19:00" }])}><I n="plus" />Tambah slot</button>
        <button type="button" className="btn" onClick={submit}><I n="check" />Simpan</button>
      </div>
    </>
  );
}

function PostEditor({ id, onClose, slots, all }: { id: string; onClose: () => void; slots: Slot[]; all: Item[] }) {
  const { rows, save, api, reload, toast, threads } = useAdmin();
  const row = rows.find((r) => r.id === id)!;
  const [d, setD] = useState<Doc>(() => structuredClone(cur(row)));
  const [lang, setLang] = useState<"en" | "id">("en");
  const [ask, setAsk] = useState<"" | "delete" | "unpublish">("");
  const [busy, setBusy] = useState(false);
  const [ins, setIns] = useState<Record<string, Record<string, number>>>({});
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const short = d.kind === "short";
  const shares: any[] = row.published?.social?.threads ?? [];
  const products = rows.filter((r) => (r.type === "product" || r.type === "project") && r.published);

  useEffect(() => {
    const ids = shares.filter((s) => s.id).map((s) => s.id).join(",");
    if (ids) fetch(`/api/threads/insights?ids=${ids}`).then((r) => r.json()).then(setIns).catch(() => {});
  }, [row.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(fn: () => Promise<unknown>, ok: string, close = false) {
    setBusy(true);
    try { await fn(); await reload(); toast(ok); if (close) onClose(); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  const draftSave = () => run(() => save([{ ...d, ...(short ? {} : { slug: { _type: "slug", current: d.slug?.current || slugify(d.title?.en ?? "") } }) }]), "Draft tersimpan.");
  const publishNow = () => run(async () => {
    await save([d]);
    const at = d.publishedAt ? new Date(d.publishedAt) : new Date();
    await api("/api/admin/agenda", { action: "publishAt", id, at: at.toISOString() });
  }, d.publishedAt && new Date(d.publishedAt).getTime() > Date.now() ? "Dijadwalkan." : "Terbit. Tampil di situs dalam beberapa detik.");
  const queue = () => {
    const at = nextFreeSlot(slots, all, id);
    if (!at) return toast("Tidak ada slot kosong. Atur slot dulu.");
    set("publishedAt", at.toISOString());
    toast(`Tanggal diisi: ${fmtDay(at)} ${fmtTime(at)}. Tekan Jadwalkan.`);
  };
  const threadsAction = (action: string, account: string) => run(() => api("/api/threads/action", { action, post: id, account }), action === "resend" ? "Dikirim ulang ke Threads." : "Dihapus dari Threads.");
  const future = d.publishedAt && new Date(d.publishedAt).getTime() > Date.now();
  const url = short ? d.link : `${SITE}/journal/${d.slug?.current ?? ""}`;

  return (
    <div className={busy ? "busy" : ""}>
      <div className="sh-h"><button type="button" className="ib" aria-label="Kembali" onClick={onClose}><I n="back" /></button><h2 className="disp" style={{ fontSize: 22 }}>{d.title?.en || "Tulisan"}</h2></div>
      <p className="muted small">{row.published ? (row.draft ? "Terbit, dengan perubahan yang belum terbit." : future ? "Terjadwal." : "Terbit.") : "Belum terbit."}{d.promoFor?._ref ? " Promo otomatis untuk ilustrasi baru." : ""}</p>
      <div className="field"><span className="lbl">Jenis</span><Seg label="Jenis" value={short ? "short" : "article"} options={[["article", "Tulisan Journal"], ["short", "Post Threads saja"]]} onChange={(v) => set("kind", v)} /></div>
      <div className="row2">
        <Text label="Judul (English)" value={d.title?.en} onChange={(v) => set("title", { ...(d.title ?? {}), en: v })} />
        <Text label="Judul (Indonesia)" value={d.title?.id} placeholder="Kosong = pakai English" onChange={(v) => set("title", { ...(d.title ?? {}), id: v })} />
      </div>
      {!row.published ? <div className="field"><span className="lbl">Tahap (Agenda)</span><Seg label="Tahap" value={d.stage ?? "draft"} options={[["idea", "Ide"], ["draft", "Draf"], ["ready", "Siap"]]} onChange={(v) => set("stage", v)} /></div> : null}
      <Text label="Catatan ide (pribadi)" long value={d.ideaNotes} onChange={(v) => set("ideaNotes", v)} />
      <label className="field"><span className="lbl">Tanggal terbit</span>
        <input type="datetime-local" value={d.publishedAt ? toLocal(new Date(d.publishedAt)) : ""} onChange={(e) => set("publishedAt", e.target.value ? new Date(e.target.value).toISOString() : undefined)} />
        <span className="hint">Tanggal nanti = terjadwal: tersembunyi sampai waktunya, lalu otomatis tampil (dan terkirim ke Threads).</span>
      </label>
      {slots.length ? <button type="button" className="btn line sm" style={{ marginBottom: 16 }} onClick={queue}>Isi dengan slot kosong berikutnya</button> : null}
      <ImageField label={short ? "Foto (opsional)" : "Foto sampul"} value={d.cover} onChange={(v) => set("cover", v)} />
      <Gallery label="Galeri (maks. 10)" max={10} value={d.gallery} onChange={(v) => set("gallery", v)} />
      {!short ? (
        <>
          <Text label="Alamat halaman" value={d.slug?.current} placeholder={slugify(d.title?.en ?? "")} hint={`/journal/${d.slug?.current || slugify(d.title?.en ?? "") || "..."}`} onChange={(v) => set("slug", { _type: "slug", current: slugify(v) })} />
          <div className="field"><span className="lbl">Isi tulisan</span><Seg label="Bahasa isi" value={lang} options={[["en", "English"], ["id", "Indonesia"]]} onChange={setLang} /></div>
          <RichEditor key={lang} label={lang === "en" ? "Isi (English)" : "Isi (Indonesia, kosong = pakai English)"} value={d.body?.[lang]} onChange={(v) => set("body", { ...(d.body ?? {}), [lang]: v })} />
          <label className="field"><span className="lbl">Terkait dengan</span>
            <select value={d.related?._ref ?? ""} onChange={(e) => set("related", e.target.value ? { _type: "reference", _ref: e.target.value } : undefined)}>
              <option value="">(tidak ada)</option>
              {products.map((r) => <option key={r.id} value={r.id}>{r.type === "product" ? `Shop: #${cur(r).no} ${cur(r).name}` : `Work: ${cur(r).title?.en ?? r.id}`}</option>)}
            </select>
          </label>
        </>
      ) : <Text label="Link (opsional)" value={d.link} type="url" onChange={(v) => set("link", v)} hint="Ditambahkan di akhir post Threads." />}
      <label className="field"><span className="lbl">Caption media sosial ({(d.caption ?? "").length}/{THREADS_LIMIT})</span>
        <textarea value={d.caption ?? ""} maxLength={THREADS_LIMIT} onChange={(e) => set("caption", e.target.value)} />
        <span className="hint">Link ke tulisan (atau Link di atas) ditambahkan otomatis.</span>
      </label>
      {threads.accounts.length ? <Accounts value={d.threadsAccounts ?? []} onChange={(a) => set("threadsAccounts", a)} /> : <p className="muted small">Belum ada akun Threads tersambung (Lainnya → Akun Threads).</p>}
      {d.threadsAccounts?.length ? <SwitchRow title="Teruskan ke Instagram Story" on={!!d.shareIgStory} onChange={(v) => set("shareIgStory", v)} /> : null}
      {shares.length ? (
        <div className="share">
          <div className="lbl" style={{ marginBottom: 8 }}>Status Threads</div>
          {shares.map((s) => (
            <div key={s._key} style={{ margin: "0 0 12px" }}>
              <b>@{s.username ?? s.account}</b>{" "}
              {s.removedAt ? <span className="chip hid">dihapus dari Threads</span> : s.id ? <a href={s.url} target="_blank" rel="noopener">lihat post</a> : <span className="chip warn">gagal: {s.error}</span>}
              {s.id && ins[s.id] ? <div className="muted small">{ins[s.id].gone ? "Sudah dihapus di aplikasi Threads." : `${ins[s.id].views ?? 0} dilihat · ${ins[s.id].likes ?? 0} suka · ${ins[s.id].replies ?? 0} balasan · ${ins[s.id].reposts ?? 0} repost`}</div> : null}
              <div style={{ display: "flex", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                <button type="button" className="btn line sm" onClick={() => threadsAction("resend", s.account)}>Kirim ulang</button>
                {s.id && !s.removedAt ? <button type="button" className="btn line sm" onClick={() => { if (window.confirm("Hapus post ini dari Threads?")) threadsAction("takedown", s.account); }}>Hapus dari Threads</button> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {!short && row.published && d.caption ? (
        <details className="copyg"><summary>Bagikan</summary><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Object.entries(shareLinks(d.caption, url ?? SITE, d.cover ? `${imgSrc(d.cover, 960)}` : undefined)).map(([k, u]) => <a key={k} className="btn line sm" href={u} target="_blank" rel="noopener">{k}</a>)}
        </div></details>
      ) : null}
      {ask ? <Confirm text={ask === "delete" ? "Hapus tulisan ini (dan dari situs)?" : "Tarik dari situs? Tulisannya tetap ada sebagai draft."} onYes={() => { const a = ask; setAsk(""); run(() => api(`/api/admin/${a}`, { id }), a === "delete" ? "Dihapus." : "Ditarik dari situs.", a === "delete"); }} onNo={() => setAsk("")} /> : (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button type="button" className="btn line" onClick={draftSave}><I n="check" />Simpan draft</button>
          <button type="button" className="btn" onClick={publishNow}><I n="send" />{future ? "Jadwalkan" : "Terbitkan"}</button>
          {row.published ? <button type="button" className="btn line" onClick={() => setAsk("unpublish")}>Tarik dari situs</button> : null}
          {row.draft && row.published ? <button type="button" className="btn line" onClick={() => run(() => api("/api/admin/discard", { id }), "Perubahan dibuang.", true)}>Buang perubahan</button> : null}
          <button type="button" className="btn line" onClick={() => setAsk("delete")}><I n="trash" />Hapus</button>
        </div>
      )}
    </div>
  );
}
