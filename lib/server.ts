import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { neon } from '@neondatabase/serverless';
import type { Product, Video } from './types';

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


// ---------- Neon Postgres ----------
// DATABASE_URL is added automatically when you connect Neon to the project in Vercel.
let schemaReady: Promise<void> | null = null;

export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error('Database is not connected yet. Connect Neon in Vercel (Storage tab) and redeploy.');
  }
  return neon(url);
}

export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price TEXT NOT NULL DEFAULT '',
        image_url TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ
      )`;
      await sql`CREATE TABLE IF NOT EXISTS videos (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL,
        youtube_id TEXT NOT NULL UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS images (
        id TEXT PRIMARY KEY,
        content_type TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

/** Returns a ready-to-use SQL client with tables created. */
export async function db() {
  await ensureSchema();
  return getSql();
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong.';
}

// ---------- Read helpers for the public pages (never throw) ----------
export async function getProducts(): Promise<Product[]> {
  try {
    const sql = await db();
    const rows = (await sql`SELECT * FROM products ORDER BY created_at DESC`) as {
      id: string; name: string; description: string; price: string; image_url: string; created_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id, name: r.name, description: r.description, price: r.price,
      imageUrl: r.image_url, createdAt: String(r.created_at),
    }));
  } catch {
    return [];
  }
}

export async function getVideos(): Promise<Video[]> {
  try {
    const sql = await db();
    const rows = (await sql`SELECT * FROM videos ORDER BY created_at DESC`) as {
      id: string; title: string; url: string; youtube_id: string; created_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id, title: r.title, url: r.url, youtubeId: r.youtube_id, createdAt: String(r.created_at),
    }));
  } catch {
    return [];
  }
}
