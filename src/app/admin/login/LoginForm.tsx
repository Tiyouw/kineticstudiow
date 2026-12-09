"use client";
import { useState } from "react";

export default function LoginForm() {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: f.get("password") }),
    }).catch(() => null);
    if (res?.ok) {
      window.location.href = "/admin";
      return;
    }
    const j = (await res?.json().catch(() => ({}))) as { message?: string } | undefined;
    setErr(j?.message ?? "Tidak bisa terhubung. Coba lagi.");
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className={busy ? "busy" : ""}>
      <input type="hidden" name="username" autoComplete="username" value="Kinetic Admin" readOnly />
      <label className="field">
        <span className="lbl">Password</span>
        <input id="pw" name="password" type={show ? "text" : "password"} autoComplete="current-password" enterKeyHint="go" autoCapitalize="off" spellCheck={false} required autoFocus />
      </label>
      <label className="chk"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Lihat password</label>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Masuk..." : "Masuk"}</button>
      <p className="muted small">HP ini tetap masuk 30 hari, sampai kamu pilih Keluar. Lupa password? Chat Tiyoouw: dia pasang password baru, lalu kamu masuk lagi.</p>
    </form>
  );
}
