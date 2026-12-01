import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { list, put } from '@vercel/blob';

// Set ADMIN_EMAIL / ADMIN_PASSWORD (and optionally ADMIN_SECRET) in Vercel env vars.
// The fallbacks keep the original login working until those are set.
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@bismillah.com').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin@123';
const SECRET = process.env.ADMIN_SECRET || `${ADMIN_PASSWORD}::bismillah-admin`;

export const COOKIE_NAME = 'ba_admin';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function sign(value: string) {
  return createHmac('sha256', SECRET).update(value).digest('hex');
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkCredentials(email: string, password: string) {
  return safeEqual(email.trim().toLowerCase(), ADMIN_EMAIL) && safeEqual(password, ADMIN_PASSWORD);
}

export function createSessionToken() {
  const expires = Date.now() + MAX_AGE * 1000;
  const payload = `admin.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token?: string) {
  if (!token) return false;
  const [role, expires, sig] = token.split('.');
  if (role !== 'admin' || !expires || !sig) return false;
  if (!safeEqual(sig, sign(`${role}.${expires}`))) return false;
  return Number(expires) > Date.now();
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: MAX_AGE,
};

export async function isAdmin() {
  const store = await cookies();
  return verifySessionToken(store.get(COOKIE_NAME)?.value);
}


// Persistent JSON storage on Vercel Blob (Vercel's filesystem is read-only at runtime).
export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    const { blobs } = await list({ prefix: name, limit: 1 });
    const blob = blobs.find((b) => b.pathname === name);
    if (!blob) return fallback;
    const res = await fetch(`${blob.url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(name: string, data: unknown) {
  await put(name, JSON.stringify(data), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}
