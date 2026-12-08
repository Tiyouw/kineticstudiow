"use client";
import { useState } from "react";

export default function LoginForm() {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: f.get("email"), password: f.get("password") }),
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
      <label className="field">
        <span className="lbl">Email</span>
        <input name="email" type="email" autoComplete="username" required inputMode="email" />
      </label>
      <label className="field">
        <span className="lbl">Password</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Masuk..." : "Masuk"}</button>
    </form>
  );
}
