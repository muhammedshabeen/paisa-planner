import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";

const scrypt = promisify(scryptCb);

export const COOKIE = "bp_session";
export const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function sign(value) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 20) throw new Error("SESSION_SECRET is missing or too short");
  return createHmac("sha256", secret).update(value).digest("hex");
}

function same(a, b) {
  const x = createHash("sha256").update(String(a)).digest();
  const y = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(x, y);
}

/* ---------- settings check ---------- */
// Names what is missing (never the values), so a deploy without its settings fails clearly and early.
export function setupProblem() {
  if (!process.env.DATABASE_URL) return "DATABASE_URL is not set. Add your Neon connection string in Vercel > Settings > Environment Variables, then redeploy.";
  const s = process.env.SESSION_SECRET;
  if (!s) return "SESSION_SECRET is not set. Add it in Vercel > Settings > Environment Variables (any random text, 40+ characters), then redeploy.";
  if (s.length < 20) return "SESSION_SECRET is too short. Use at least 40 random characters, then redeploy.";
  return null;
}

/* ---------- passwords (scrypt, random salt per user) ---------- */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

// Used when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = `scrypt$${"00".repeat(16)}$${"00".repeat(64)}`;

export async function verifyPassword(password, stored) {
  const [kind, saltHex, keyHex] = (stored || DUMMY_HASH).split("$");
  if (kind !== "scrypt" || !saltHex || !keyHex) return false;
  const key = await scrypt(String(password), Buffer.from(saltHex, "hex"), 64);
  const want = Buffer.from(keyHex, "hex");
  return Boolean(stored) && want.length === key.length && timingSafeEqual(key, want);
}

/* ---------- input checks ---------- */
export function cleanEmail(v) {
  return typeof v === "string" ? v.trim().toLowerCase() : "";
}
export function emailOk(v) {
  return v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
export function passwordProblem(v) {
  if (typeof v !== "string" || v.length < 8) return "Use at least 8 characters for your password.";
  if (v.length > 200) return "That password is too long.";
  return null;
}

/* ---------- session cookie: "<userId>.<expiry>.<signature>" ---------- */
export function newToken(userId) {
  const body = `${userId}.${Date.now() + MAX_AGE * 1000}`;
  return `${body}.${sign(body)}`;
}

export function readToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [uid, exp, sig] = parts;
  if (!/^\d+$/.test(uid) || !/^\d+$/.test(exp)) return null;
  let good;
  try { good = sign(`${uid}.${exp}`); } catch { return null; }
  if (!same(sig, good) || Number(exp) <= Date.now()) return null;
  return Number(uid);
}

export async function currentUserId() {
  const jar = await cookies();
  return readToken(jar.get(COOKIE)?.value);
}

export function setSession(res, userId) {
  res.cookies.set(COOKIE, newToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return res;
}
