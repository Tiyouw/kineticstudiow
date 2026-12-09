/**
 * Admin login (one admin, Fatwa): password only, like the Jagad and FOBA admins. PBKDF2-hashed in D1 (users row "admin"). A session is a random cookie whose SHA-256 is
 * stored (the cookie itself never is), valid 30 days, with a CSRF token every write must echo in `x-csrf`.
 * Five wrong passwords from one IP lock that IP for 15 minutes; 20 in a row from anywhere lock the login for 15 minutes.
 * The plain password lives only in the enowX vault ("kinetic-admin"); scripts/cms/set_admin_password.py uploads its hash.
 */
import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { sql } from "./db";

export const COOKIE = "kinetic_admin";
const DAYS = 30;
const ITER = 210_000;
const MAX_FAILS = 5;
const LOCK_MIN = 15;
const MAX_FAILS_ALL = 20;
/** The one admin account's key in users/sessions. */
export const ADMIN = "admin";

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

async function fail(key: string, max = MAX_FAILS) {
  const until = new Date(Date.now() + LOCK_MIN * 60_000).toISOString();
  // a lock that ran out starts a fresh count
  await sql(
    "insert into login_fails (key, n, until) values (?, 1, null) on conflict(key) do update set " +
      "n = case when until is not null and until <= ? then 1 else n + 1 end, " +
      "until = case when until is not null and until <= ? then null when n + 1 >= ? then ? else until end",
    [key, new Date().toISOString(), new Date().toISOString(), max, until],
  );
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function login(password: string): Promise<LoginResult> {
  const email = ADMIN;
  const ip = await clientIp();
  const ipKey = `ip:${ip}`, allKey = "all";
  for (const k of [ipKey, allKey]) if (await locked(k)) return { ok: false, error: `Terlalu banyak percobaan. Coba lagi dalam ${LOCK_MIN} menit.` };
  const [u] = await sql<{ pass_hash: string }>("select pass_hash from users where email = ?", [email]);
  if (!u || !checkPassword(password, u.pass_hash)) {
    await fail(ipKey);
    await fail(allKey, MAX_FAILS_ALL);
    return { ok: false, error: "Password salah." };
  }
  for (const k of [ipKey, allKey]) await sql("delete from login_fails where key = ?", [k]);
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

/** Sets (or replaces) the one admin's password hash and signs every device out. Mirrors scripts/cms/set_admin_password.py. */
export async function setAdminHash(passHash: string) {
  await sql("insert into users (email, pass_hash, created_at) values (?, ?, ?) on conflict(email) do update set pass_hash = excluded.pass_hash", [
    ADMIN, passHash, new Date().toISOString(),
  ]);
  await sql("delete from users where email <> ?", [ADMIN]);
  await sql("delete from sessions", []);
}
