"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fragment, useEffect, useState } from "react";
import { Seg, useAdmin } from "./shared";

const KIND: Record<string, string> = { order: "Tanya ilustrasi premade", ask: "Pertanyaan soal ilustrasi", custom: "Brief custom", project: "Dari halaman karya", general: "Chat WhatsApp umum", email: "Email" };
const n = (x: number | undefined) => (x ?? 0).toLocaleString("id-ID");

/** Lainnya → Statistik: WhatsApp/email clicks, visitors (Cloudflare Web Analytics) and Threads numbers. */
export function StatsView() {
  const { api } = useAdmin();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setData(null);
    setErr("");
    api(`/api/stats?days=${days}`).then(setData).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [days, api]);
  const max = (l: { count?: number; views?: number }[]) => Math.max(1, ...l.map((x) => x.count ?? x.views ?? 0));
  return (
    <>
      <div className="secthead"><div><h2 className="disp">Statistik</h2><span className="muted">{data ? `Diperbarui ${new Date(data.generatedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : "Memuat..."}</span></div></div>
      <div style={{ margin: "0 0 16px", maxWidth: 360 }}><Seg label="Rentang" value={days} options={[[7, "7 hari"], [30, "30 hari"], [90, "90 hari"]]} onChange={setDays} /></div>
      {err ? <p className="err">{err}</p> : null}
      {data ? (
        <>
          <h3 className="disp" style={{ fontSize: 20 }}>Klik WhatsApp &amp; email</h3>
          <div className="stat">
            <div><span className="lbl">Total</span><b>{n(data.clicks.total)}</b></div>
            <div><span className="lbl">Tanya ilustrasi</span><b>{n(data.clicks.byKind.order + data.clicks.byKind.ask)}</b></div>
            <div><span className="lbl">Brief custom</span><b>{n(data.clicks.byKind.custom)}</b></div>
            <div><span className="lbl">Email</span><b>{n(data.clicks.byKind.email)}</b></div>
          </div>
          <div className="bars" aria-label="Klik per hari">{data.clicks.byDay.map((d: any) => <i key={d.day} title={`${d.day}: ${d.count}`} style={{ height: `${(d.count / max(data.clicks.byDay)) * 100}%` }} />)}</div>
          <div className="kv">{Object.entries(KIND).map(([k, l]) => <Fragment key={k}><span>{l}</span><b>{n(data.clicks.byKind[k])}</b></Fragment>)}</div>
          {data.clicks.topProducts.length ? (<><div className="lbl">Ilustrasi paling diminati</div><div className="kv">{data.clicks.topProducts.map((p: any) => <Fragment key={p.slug}><span>{p.name}</span><b>{n(p.count)}</b></Fragment>)}</div></>) : null}

          <h3 className="disp" style={{ fontSize: 20 }}>Pengunjung</h3>
          {data.visitors.connected ? (
            <>
              <div className="stat">
                <div><span className="lbl">Kunjungan</span><b>{n(data.visitors.visits)}</b></div>
                <div><span className="lbl">Halaman dilihat</span><b>{n(data.visitors.views)}</b></div>
              </div>
              <div className="bars" aria-label="Pengunjung per hari">{data.visitors.byDay.map((d: any) => <i key={d.day} title={`${d.day}: ${d.views}`} style={{ height: `${(d.views / max(data.visitors.byDay)) * 100}%` }} />)}</div>
              {(["pages", "countries", "sources", "devices"] as const).map((k) => (
                <div key={k}><div className="lbl">{({ pages: "Halaman", countries: "Negara", sources: "Dari mana", devices: "Perangkat" } as any)[k]}</div>
                  <div className="kv">{data.visitors[k].map((r: any) => <Fragment key={r.label}><span>{r.label}</span><b>{n(r.views)}</b></Fragment>)}</div></div>
              ))}
            </>
          ) : <p className="muted">Belum tersambung ke Cloudflare Web Analytics ({data.visitors.reason}).</p>}

          <h3 className="disp" style={{ fontSize: 20 }}>Threads</h3>
          {data.threads.accounts.length ? data.threads.accounts.map((a: any) => (
            <div key={a.username} className="rev">
              <b>@{a.username}</b>{a.error ? <p className="err">{a.error}</p> : null}
              <div className="stat" style={{ marginTop: 8 }}>
                <div><span className="lbl">Pengikut</span><b>{a.followers ?? "-"}</b></div>
                <div><span className="lbl">Dilihat</span><b>{n(a.views)}</b></div>
                <div><span className="lbl">Suka</span><b>{n(a.likes)}</b></div>
                <div><span className="lbl">Balasan</span><b>{n(a.replies)}</b></div>
              </div>
              {a.topPosts?.length ? <><div className="lbl">Post terbaik</div><div className="kv">{a.topPosts.map((p: any) => <Fragment key={p.url}><a href={p.url} target="_blank" rel="noopener">{p.text || "(tanpa teks)"}</a><b>{n(p.views)}</b></Fragment>)}</div></> : null}
            </div>
          )) : <p className="muted">Belum ada akun Threads tersambung.</p>}
        </>
      ) : null}
    </>
  );
}
