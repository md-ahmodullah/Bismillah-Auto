import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { isAdmin } from '@/lib/server';

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: 'Image storage is not connected yet. Create a Blob store in Vercel (Storage tab) and redeploy.' },
      { status: 500 }
    );
  }

  const form = await request.formData();
  const image = form.get('image') as File | null;
  if (!image || !image.size) return NextResponse.json({ error: 'No image provided.' }, { status: 400 });
  if (!image.type.startsWith('image/')) return NextResponse.json({ error: 'File must be an image.' }, { status: 400 });
  if (image.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'Image is too large (max 4 MB).' }, { status: 413 });

  try {
    const ext = image.type === 'image/png' ? 'png' : image.type === 'image/webp' ? 'webp' : 'jpg';
    const blob = await put(`products/${Date.now()}.${ext}`, image, {
      access: 'public',
      contentType: image.type,
      addRandomSuffix: true,
    });
    return NextResponse.json({ url: blob.url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Image upload failed.' },
      { status: 502 }
    );
  }
}
