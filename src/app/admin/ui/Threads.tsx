"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { Confirm, I, useAdmin } from "./shared";

/** Lainnya → Akun Threads: connect accounts (OAuth on the live site's address), see their state, disconnect. */
export function ThreadsView() {
  const { threads, api, reload, toast } = useAdmin();
  const [note, setNote] = useState<{ ok?: string; error?: string }>({});
  const [ask, setAsk] = useState<string | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("ok")) setNote({ ok: `Tersambung: @${p.get("user") ?? ""}` });
    else if (p.get("error")) setNote({ error: p.get("error") ?? "" });
  }, []);
  async function disconnect(id: string) {
    setAsk(null);
    try { await api("/api/threads/disconnect", { account: id }); await reload(); toast("Akun diputus."); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
  }
  return (
    <>
      <div className="secthead"><div><h2 className="disp">Akun Threads</h2><span className="muted">Untuk posting otomatis dari Journal</span></div></div>
      {note.ok ? <p className="chip ok" role="status">{note.ok}</p> : null}
      {note.error ? <p className="err" role="alert">{note.error}</p> : null}
      {!threads.configured ? <p className="err">Aplikasi Threads belum dikonfigurasi di server (App ID / App Secret).</p> : null}
      {threads.accounts.length ? threads.accounts.map((a) => (
        <div key={a.id} className="row">
          <div className="meta">
            <div className="nm" style={{ textTransform: "none" }}>@{a.username ?? a.id}</div>
            <div className="muted small">
              {a.connected ? `Tersambung${a.expiresAt ? `, akses berlaku sampai ${new Date(a.expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })} (diperpanjang otomatis)` : ""}` : "Tidak tersambung"}
            </div>
            {a.lastError ? <div className="chip warn">{a.lastError}</div> : null}
          </div>
          {ask === a.id ? <Confirm text={`Putuskan @${a.username ?? a.id}?`} onYes={() => disconnect(a.id)} onNo={() => setAsk(null)} /> : <button type="button" className="btn line sm" onClick={() => setAsk(a.id)}>Putuskan</button>}
        </div>
      )) : <p className="muted">Belum ada akun tersambung.</p>}
      {/* a full page load: the route redirects to Threads (not a page Link can prefetch) */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="btn" style={{ marginTop: 16 }} href="/api/threads/connect"><I n="plus" />Sambungkan akun Threads</a>
      <p className="muted small">Kamu akan diarahkan ke Threads untuk memberi izin, lalu kembali ke sini. Bisa lebih dari satu akun.</p>
    </>
  );
}
