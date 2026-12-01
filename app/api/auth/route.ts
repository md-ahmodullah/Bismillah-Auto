import { NextResponse } from 'next/server';
import { COOKIE_NAME, checkCredentials, createSessionToken, isAdmin, sessionCookieOptions } from '@/lib/server';

export const dynamic = 'force-dynamic';

// GET -> am I logged in?
export async function GET() {
  return NextResponse.json({ loggedIn: await isAdmin() });
}

// POST -> log in
export async function POST(request: Request) {
  const { email = '', password = '' } = await request.json().catch(() => ({}));
  if (!checkCredentials(String(email), String(password))) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }
  const res = NextResponse.json({ success: true });
  res.cookies.set(COOKIE_NAME, createSessionToken(), sessionCookieOptions);
  return res;
}

// DELETE -> log out
export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(COOKIE_NAME, '', { path: '/', maxAge: 0 });
  return res;
}
