import { NextResponse } from 'next/server';
import { isAdmin, readJson, writeJson } from '@/lib/server';
import type { Product } from '@/lib/types';

export const dynamic = 'force-dynamic';
const FILE = 'data/products.json';
const unauthorized = () => NextResponse.json({ error: 'Please log in again.' }, { status: 401 });

export async function GET() {
  const products = await readJson<Product[]>(FILE, []);
  return NextResponse.json(products, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  const body = await request.json();
  if (!body.name?.trim()) return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
  if (!body.imageUrl) return NextResponse.json({ error: 'Product image is required.' }, { status: 400 });

  const products = await readJson<Product[]>(FILE, []);
  const product: Product = {
    id: Date.now().toString(),
    name: String(body.name).trim(),
    description: String(body.description || '').trim(),
    price: String(body.price || '').trim(),
    imageUrl: body.imageUrl,
    createdAt: new Date().toISOString(),
  };
  products.unshift(product);
  await writeJson(FILE, products);
  return NextResponse.json(product, { status: 201 });
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  const body = await request.json();
  const products = await readJson<Product[]>(FILE, []);
  const i = products.findIndex((p) => p.id === body.id);
  if (i === -1) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  if (!body.name?.trim()) return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
  products[i] = {
    ...products[i],
    name: String(body.name).trim(),
    description: String(body.description || '').trim(),
    price: String(body.price || '').trim(),
    imageUrl: body.imageUrl || products[i].imageUrl,
    updatedAt: new Date().toISOString(),
  };
  await writeJson(FILE, products);
  return NextResponse.json(products[i]);
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await request.json();
  const products = await readJson<Product[]>(FILE, []);
  await writeJson(FILE, products.filter((p) => p.id !== id));
  return NextResponse.json({ success: true });
}
