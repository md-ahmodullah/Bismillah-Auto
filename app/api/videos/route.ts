import { NextResponse } from 'next/server';
import { isAdmin, db, errorMessage } from '@/lib/server';
import { extractYouTubeId } from '@/lib/types';

export const dynamic = 'force-dynamic';
const unauthorized = () => NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
const fail = (e: unknown) => NextResponse.json({ error: errorMessage(e) }, { status: 500 });
const badLink = () => NextResponse.json({ error: 'Please paste a valid YouTube link.' }, { status: 400 });

type Row = { id: string; title: string; url: string; youtube_id: string; created_at: string };
const toVideo = (r: Row) => ({ id: r.id, title: r.title, url: r.url, youtubeId: r.youtube_id, createdAt: r.created_at });
const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export async function GET() {
  try {
    const sql = await db();
    const rows = (await sql`SELECT * FROM videos ORDER BY created_at DESC`) as Row[];
    return NextResponse.json(rows.map(toVideo), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await request.json();
    const youtubeId = extractYouTubeId(String(body.url || ''));
    if (!youtubeId) return badLink();
    const sql = await db();
    const dup = await sql`SELECT 1 FROM videos WHERE youtube_id = ${youtubeId}`;
    if (dup.length) return NextResponse.json({ error: 'This video is already added.' }, { status: 409 });
    const rows = (await sql`
      INSERT INTO videos (id, title, url, youtube_id)
      VALUES (${Date.now().toString()}, ${String(body.title || '').trim()}, ${watchUrl(youtubeId)}, ${youtubeId})
      RETURNING *`) as Row[];
    return NextResponse.json(toVideo(rows[0]), { status: 201 });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await request.json();
    const youtubeId = extractYouTubeId(String(body.url || ''));
    if (!youtubeId) return badLink();
    const sql = await db();
    const clash = await sql`SELECT 1 FROM videos WHERE youtube_id = ${youtubeId} AND id <> ${body.id}`;
    if (clash.length) return NextResponse.json({ error: 'This video is already added.' }, { status: 409 });
    const rows = (await sql`
      UPDATE videos SET title = ${String(body.title || '').trim()}, url = ${watchUrl(youtubeId)}, youtube_id = ${youtubeId}
      WHERE id = ${body.id} RETURNING *`) as Row[];
    if (!rows.length) return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    return NextResponse.json(toVideo(rows[0]));
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  try {
    const { id } = await request.json();
    const sql = await db();
    await sql`DELETE FROM videos WHERE id = ${id}`;
    return NextResponse.json({ success: true });
  } catch (e) {
    return fail(e);
  }
}
