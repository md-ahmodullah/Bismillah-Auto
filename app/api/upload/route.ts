import { NextResponse } from 'next/server';
import { isAdmin, db, errorMessage } from '@/lib/server';

// Product photos are stored in Neon (compressed by the dashboard before upload).
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  }
  try {
    const form = await request.formData();
    const image = form.get('image') as File | null;
    if (!image || !image.size) return NextResponse.json({ error: 'No image provided.' }, { status: 400 });
    if (!image.type.startsWith('image/')) return NextResponse.json({ error: 'File must be an image.' }, { status: 400 });
    if (image.size > 3 * 1024 * 1024) return NextResponse.json({ error: 'Image is too large (max 3 MB).' }, { status: 413 });

    const sql = await db();
    const id = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
    const data = Buffer.from(await image.arrayBuffer()).toString('base64');
    await sql`INSERT INTO images (id, content_type, data) VALUES (${id}, ${image.type}, ${data})`;
    return NextResponse.json({ url: `/api/images/${id}` });
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e) }, { status: 500 });
  }
}
