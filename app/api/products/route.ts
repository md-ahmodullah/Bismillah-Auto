import { NextResponse } from 'next/server';
import { isAdmin, db, errorMessage } from '@/lib/server';

export const dynamic = 'force-dynamic';
const unauthorized = () => NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
const fail = (e: unknown) => NextResponse.json({ error: errorMessage(e) }, { status: 500 });

const IMG_PREFIX = '/api/images/';

type Row = {
  id: string; name: string; description: string; price: string;
  image_url: string; created_at: string; updated_at: string | null;
};
const toProduct = (r: Row) => ({
  id: r.id, name: r.name, description: r.description, price: r.price,
  imageUrl: r.image_url, createdAt: r.created_at, updatedAt: r.updated_at ?? undefined,
});

async function removeImage(sql: Awaited<ReturnType<typeof db>>, url?: string | null) {
  if (url && url.startsWith(IMG_PREFIX)) {
    await sql`DELETE FROM images WHERE id = ${url.slice(IMG_PREFIX.length)}`;
  }
}

export async function GET() {
  try {
    const sql = await db();
    const rows = (await sql`SELECT * FROM products ORDER BY created_at DESC`) as Row[];
    return NextResponse.json(rows.map(toProduct), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await request.json();
    if (!body.name?.trim()) return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
    if (!body.imageUrl) return NextResponse.json({ error: 'Product image is required.' }, { status: 400 });
    const sql = await db();
    const id = Date.now().toString();
    const rows = (await sql`
      INSERT INTO products (id, name, description, price, image_url)
      VALUES (${id}, ${String(body.name).trim()}, ${String(body.description || '').trim()},
              ${String(body.price || '').trim()}, ${String(body.imageUrl)})
      RETURNING *`) as Row[];
    return NextResponse.json(toProduct(rows[0]), { status: 201 });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await request.json();
    if (!body.name?.trim()) return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
    const sql = await db();
    const existing = (await sql`SELECT * FROM products WHERE id = ${body.id}`) as Row[];
    if (!existing.length) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const imageUrl = body.imageUrl || existing[0].image_url;
    const rows = (await sql`
      UPDATE products SET name = ${String(body.name).trim()},
        description = ${String(body.description || '').trim()},
        price = ${String(body.price || '').trim()},
        image_url = ${imageUrl}, updated_at = now()
      WHERE id = ${body.id} RETURNING *`) as Row[];
    if (imageUrl !== existing[0].image_url) await removeImage(sql, existing[0].image_url);
    return NextResponse.json(toProduct(rows[0]));
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  try {
    const { id } = await request.json();
    const sql = await db();
    const rows = (await sql`DELETE FROM products WHERE id = ${id} RETURNING image_url`) as { image_url: string }[];
    await removeImage(sql, rows[0]?.image_url);
    return NextResponse.json({ success: true });
  } catch (e) {
    return fail(e);
  }
}
