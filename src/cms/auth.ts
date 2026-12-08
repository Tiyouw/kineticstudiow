/**
 * Admin login (Fatwa only): email + password, PBKDF2-hashed in D1. A session is a random cookie whose SHA-256 is
 * stored (the cookie itself never is), valid 30 days, with a CSRF token every write must echo in `x-csrf`.
 * Five wrong tries per email or per IP lock that key for 15 minutes.
 */
import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { sql } from "./db";

export const COOKIE = "kinetic_admin";
const DAYS = 30;
const ITER = 210_000;
const MAX_FAILS = 5;
const LOCK_MIN = 15;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function hashPassword(pw: string, salt = randomBytes(16).toString("hex"), iter = ITER) {
  return `pbkdf2-sha256$${iter}$${salt}$${pbkdf2Sync(pw, salt, iter, 32, "sha256").toString("hex")}`;
}

export function checkPassword(pw: string, stored: string) {
  const [alg, iter, salt, hash] = stored.split("$");
  if (alg !== "pbkdf2-sha256" || !hash) return false;
  const a = Buffer.from(pbkdf2Sync(pw, salt, Number(iter), 32, "sha256").toString("hex"));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "?";
}

async function locked(key: string) {
  const [r] = await sql<{ n: number; until: string | null }>("select n, until from login_fails where key = ?", [key]);
  return !!r?.until && r.until > new Date().toISOString();
}

async function fail(key: string) {
  const until = new Date(Date.now() + LOCK_MIN * 60_000).toISOString();
  await sql(
    "insert into login_fails (key, n, until) values (?, 1, null) on conflict(key) do update set n = n + 1, until = case when n + 1 >= ? then ? else until end",
    [key, MAX_FAILS, until],
  );
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function login(emailIn: string, password: string): Promise<LoginResult> {
  const email = emailIn.trim().toLowerCase();
  const ip = await clientIp();
  const keys = [`email:${email}`, `ip:${ip}`];
  for (const k of keys) if (await locked(k)) return { ok: false, error: `Terlalu banyak percobaan. Coba lagi dalam ${LOCK_MIN} menit.` };
  const [u] = await sql<{ pass_hash: string }>("select pass_hash from users where email = ?", [email]);
  if (!u || !checkPassword(password, u.pass_hash)) {
    for (const k of keys) await fail(k);
    return { ok: false, error: "Email atau password salah." };
  }
  for (const k of keys) await sql("delete from login_fails where key = ?", [k]);
  const token = randomBytes(32).toString("base64url");
  const csrf = randomBytes(18).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await sql("insert into sessions (id, email, csrf, expires, created_at) values (?, ?, ?, ?, ?)", [sha(token), email, csrf, expires.toISOString(), new Date().toISOString()]);
  await sql("delete from sessions where expires < ?", [new Date().toISOString()]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires });
  return { ok: true };
}

export type Session = { email: string; csrf: string };

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [s] = await sql<{ email: string; csrf: string; expires: string }>("select email, csrf, expires from sessions where id = ?", [sha(token)]);
  if (!s || s.expires < new Date().toISOString()) return null;
  return { email: s.email, csrf: s.csrf };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql("delete from sessions where id = ?", [sha(token)]);
  jar.delete(COOKIE);
}

/** For admin API routes: the session, and for writes a matching CSRF header. Null = refuse. */
export async function requireAdmin(req: Request): Promise<Session | null> {
  const s = await getSession();
  if (!s) return null;
  if (req.method !== "GET" && req.method !== "HEAD" && req.headers.get("x-csrf") !== s.csrf) return null;
  return s;
}

/** Sets (or replaces) the admin account. Used by scripts/cms/set-admin.ts, never by a web request. */
export async function setUser(email: string, passHash: string) {
  await sql("insert into users (email, pass_hash, created_at) values (?, ?, ?) on conflict(email) do update set pass_hash = excluded.pass_hash", [
    email.trim().toLowerCase(), passHash, new Date().toISOString(),
  ]);
  await sql("delete from sessions where email = ?", [email.trim().toLowerCase()]);
}
