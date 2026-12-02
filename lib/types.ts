export interface Product {
  id: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Video {
  id: string;
  title: string;
  url: string;
  youtubeId: string;
  createdAt: string;
}

export function extractYouTubeId(input: string): string | null {
  const text = input.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  try {
    const u = new URL(text.startsWith('http') ? text : `https://${text}`);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else {
        const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/);
        if (m) id = m[2];
      }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Shows a price with the Taka sign, e.g. "1850" -> "৳1,850". Strips any $, Tk, ৳ the admin typed. */
export function formatPrice(price?: string | number | null): string {
  if (price === null || price === undefined) return '';
  const raw = String(price).trim();
  if (!raw) return '';
  const cleaned = raw.replace(/[৳$€£]|tk\.?|taka|bdt|usd/gi, '').trim();
  const num = Number(cleaned.replace(/,/g, ''));
  if (cleaned && !Number.isNaN(num)) return `৳${num.toLocaleString('en-US')}`;
  return `৳${cleaned}`;
}
