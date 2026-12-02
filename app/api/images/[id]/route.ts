import { db } from '@/lib/server';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const sql = await db();
    const rows = (await sql`SELECT content_type, data FROM images WHERE id = ${id}`) as { content_type: string; data: string }[];
    if (!rows.length) return new Response('Not found', { status: 404 });
    return new Response(Buffer.from(rows[0].data, 'base64'), {
      headers: {
        'Content-Type': rows[0].content_type,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Error', { status: 500 });
  }
}
