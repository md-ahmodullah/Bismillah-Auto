import { NextResponse } from 'next/server';
import { isAdmin, readJson, writeJson } from '@/lib/server';
import { extractYouTubeId, type Video } from '@/lib/types';

export const dynamic = 'force-dynamic';
const FILE = 'data/videos.json';
const unauthorized = () => NextResponse.json({ error: 'Please log in again.' }, { status: 401 });

export async function GET() {
  const videos = await readJson<Video[]>(FILE, []);
  return NextResponse.json(videos, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  const body = await request.json();
  const youtubeId = extractYouTubeId(String(body.url || ''));
  if (!youtubeId) return NextResponse.json({ error: 'Please paste a valid YouTube link.' }, { status: 400 });

  const videos = await readJson<Video[]>(FILE, []);
  if (videos.some((v) => v.youtubeId === youtubeId)) {
    return NextResponse.json({ error: 'This video is already added.' }, { status: 409 });
  }
  const video: Video = {
    id: Date.now().toString(),
    title: String(body.title || '').trim(),
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
    youtubeId,
    createdAt: new Date().toISOString(),
  };
  videos.unshift(video);
  await writeJson(FILE, videos);
  return NextResponse.json(video, { status: 201 });
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  const body = await request.json();
  const videos = await readJson<Video[]>(FILE, []);
  const i = videos.findIndex((v) => v.id === body.id);
  if (i === -1) return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
  const youtubeId = extractYouTubeId(String(body.url || ''));
  if (!youtubeId) return NextResponse.json({ error: 'Please paste a valid YouTube link.' }, { status: 400 });
  videos[i] = {
    ...videos[i],
    title: String(body.title || '').trim(),
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
    youtubeId,
  };
  await writeJson(FILE, videos);
  return NextResponse.json(videos[i]);
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await request.json();
  const videos = await readJson<Video[]>(FILE, []);
  await writeJson(FILE, videos.filter((v) => v.id !== id));
  return NextResponse.json({ success: true });
}
