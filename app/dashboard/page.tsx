'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { formatPrice, type Product, type Video } from '@/lib/types';

type Tab = 'overview' | 'products' | 'videos';
type Toast = { type: 'ok' | 'err'; text: string } | null;

const ytThumb = (id: string) => `https://img.youtube.com/vi/${id}/mqdefault.jpg`;

/** Shrink phone photos before upload (keeps them well under Vercel's 4.5 MB request limit). */
async function compressImage(file: File, maxSide = 1200, quality = 0.8): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

const Icon = ({ d, className = 'w-5 h-5' }: { d: string; className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);
const ICONS = {
  home: 'M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10',
  box: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10',
  video: 'M15 10l4.55-2.28A1 1 0 0121 8.62v6.76a1 1 0 01-1.45.9L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z',
  plus: 'M12 4v16m8-8H4',
  edit: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.4-9.6a2 2 0 112.8 2.8L11.8 15H9v-2.8l8.6-8.8z',
  trash: 'M19 7l-.87 12.14A2 2 0 0116.14 21H7.86a2 2 0 01-2-1.86L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
  logout: 'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7zm10 3a3 3 0 100-6 3 3 0 000 6z',
  eyeOff: 'M3 3l18 18M10.6 10.6a3 3 0 004.2 4.2M9.9 5.1A9.8 9.8 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4.2M6.6 6.6A17 17 0 002 12s3.6 7 10 7a9.7 9.7 0 004.4-1',
  close: 'M6 18L18 6M6 6l12 12',
  image: 'M4 16l4.6-4.6a2 2 0 012.8 0L16 16m-2-2l1.6-1.6a2 2 0 012.8 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  play: 'M8 5v14l11-7z',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3.6 9h16.8M3.6 15h16.8M12 3a14.3 14.3 0 010 18M12 3a14.3 14.3 0 000 18',
};

const inputCls =
  'w-full border border-gray-200 bg-white rounded-xl px-4 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0A7E7E]/40 focus:border-[#0A7E7E]';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 bg-[#0A7E7E] text-white font-semibold px-5 py-3 rounded-xl active:scale-[0.98] disabled:opacity-60 transition';

function Spinner() {
  return (
    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  );
}

export default function DashboardPage() {
  const [authState, setAuthState] = useState<'checking' | 'out' | 'in'>('checking');
  const [tab, setTab] = useState<Tab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<Toast>(null);

  // login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // product form
  const [productSheet, setProductSheet] = useState<{ open: boolean; editing: Product | null }>({ open: false, editing: null });
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pFile, setPFile] = useState<File | null>(null);
  const [pPreview, setPPreview] = useState<string | null>(null);
  const [pSaving, setPSaving] = useState(false);
  const [pError, setPError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // video form
  const [videoSheet, setVideoSheet] = useState<{ open: boolean; editing: Video | null }>({ open: false, editing: null });
  const [vTitle, setVTitle] = useState('');
  const [vUrl, setVUrl] = useState('');
  const [vSaving, setVSaving] = useState(false);
  const [vError, setVError] = useState('');
  const [playing, setPlaying] = useState<string | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [p, v] = await Promise.all([
        fetch('/api/products', { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/videos', { cache: 'no-store' }).then((r) => r.json()),
      ]);
      setProducts(Array.isArray(p) ? p : []);
      setVideos(Array.isArray(v) ? v : []);
    } catch {
      showToast('err', 'Could not load data. Check your connection.');
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetch('/api/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setAuthState(d.loggedIn ? 'in' : 'out'))
      .catch(() => setAuthState('out'));
  }, []);

  useEffect(() => {
    if (authState === 'in') loadData();
  }, [authState, loadData]);

  // lock page scroll while a sheet is open
  useEffect(() => {
    const open = productSheet.open || videoSheet.open;
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [productSheet.open, videoSheet.open]);

  function handleSessionExpired() {
    setAuthState('out');
    setLoginError('Session expired. Please sign in again.');
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setLoginError(d.error || 'Invalid email or password.');
      } else {
        setPassword('');
        setShowPassword(false);
        setAuthState('in');
      }
    } catch {
      setLoginError('Network error. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth', { method: 'DELETE' });
    setAuthState('out');
    setEmail('');
    setPassword('');
    setTab('overview');
  }

  /* ---------- Products ---------- */
  function openProductSheet(p: Product | null) {
    setProductSheet({ open: true, editing: p });
    setPName(p?.name || '');
    setPDesc(p?.description || '');
    setPPrice(p?.price || '');
    setPFile(null);
    setPPreview(p?.imageUrl || null);
    setPError('');
  }
  function closeProductSheet() {
    setProductSheet({ open: false, editing: null });
    if (fileRef.current) fileRef.current.value = '';
  }
  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    if (!f) return;
    setPFile(f);
    setPPreview(URL.createObjectURL(f));
    setPError('');
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    const editing = productSheet.editing;
    if (!pName.trim()) return setPError('Please enter the product name.');
    if (!editing && !pFile) return setPError('Please choose a product image.');
    setPSaving(true);
    setPError('');
    try {
      let imageUrl = editing?.imageUrl;
      if (pFile) {
        const small = await compressImage(pFile);
        const form = new FormData();
        form.append('image', small);
        const up = await fetch('/api/upload', { method: 'POST', body: form });
        if (up.status === 401) return handleSessionExpired();
        const upData = await up.json().catch(() => ({}));
        if (!up.ok) throw new Error(upData.error || 'Image upload failed.');
        imageUrl = upData.url;
      }
      const res = await fetch('/api/products', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editing?.id, name: pName, description: pDesc, price: pPrice, imageUrl }),
      });
      if (res.status === 401) return handleSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the product.');
      await loadData();
      closeProductSheet();
      showToast('ok', editing ? 'Product updated' : 'Product added');
    } catch (err) {
      setPError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setPSaving(false);
    }
  }

  async function deleteProduct(p: Product) {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    const res = await fetch('/api/products', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id }),
    });
    if (res.status === 401) return handleSessionExpired();
    if (!res.ok) return showToast('err', 'Could not delete the product.');
    await loadData();
    showToast('ok', 'Product deleted');
  }

  /* ---------- Videos ---------- */
  function openVideoSheet(v: Video | null) {
    setVideoSheet({ open: true, editing: v });
    setVTitle(v?.title || '');
    setVUrl(v?.url || '');
    setVError('');
  }
  async function saveVideo(e: React.FormEvent) {
    e.preventDefault();
    const editing = videoSheet.editing;
    setVSaving(true);
    setVError('');
    try {
      const res = await fetch('/api/videos', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editing?.id, title: vTitle, url: vUrl }),
      });
      if (res.status === 401) return handleSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the video.');
      await loadData();
      setVideoSheet({ open: false, editing: null });
      showToast('ok', editing ? 'Video updated' : 'Video added');
    } catch (err) {
      setVError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setVSaving(false);
    }
  }
  async function deleteVideo(v: Video) {
    if (!confirm('Delete this video? This cannot be undone.')) return;
    const res = await fetch('/api/videos', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: v.id }),
    });
    if (res.status === 401) return handleSessionExpired();
    if (!res.ok) return showToast('err', 'Could not delete the video.');
    await loadData();
    showToast('ok', 'Video deleted');
  }

  /* ---------- Screens ---------- */
  if (authState === 'checking') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 text-[#0A7E7E]">
        <Spinner />
      </div>
    );
  }

  if (authState === 'out') {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#0A7E7E] to-[#065f5f] flex flex-col justify-center px-5 py-8">
        <div className="mx-auto w-full max-w-sm">
          <div className="text-center text-white mb-6">
            <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center">
              <Icon d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold">Bismillah Auto</h1>
            <p className="text-white/80 text-sm mt-1">Admin Dashboard</p>
          </div>
          <form onSubmit={handleLogin} className="bg-white rounded-2xl shadow-xl p-5 space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <input
                id="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none"
                value={email} onChange={(e) => setEmail(e.target.value)}
                className={inputCls} placeholder="you@example.com" required
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pr-12`} placeholder="Enter your password" required
                />
                <button
                  type="button" onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-4 text-gray-500 active:text-[#0A7E7E]"
                >
                  <Icon d={showPassword ? ICONS.eyeOff : ICONS.eye} />
                </button>
              </div>
            </div>
            {loginError && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{loginError}</p>}
            <button type="submit" disabled={loggingIn} className={`${primaryBtn} w-full`}>
              {loggingIn ? <><Spinner /> Signing in…</> : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Overview', icon: ICONS.home },
    { id: 'products', label: 'Products', icon: ICONS.box },
    { id: 'videos', label: 'Videos', icon: ICONS.video },
  ];

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-gray-900">
      <header className="sticky top-0 z-30 bg-[#0A7E7E] text-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between shadow">
        <div>
          <h1 className="text-lg font-bold leading-tight">Bismillah Auto</h1>
          <p className="text-xs text-white/75">Admin Dashboard</p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm bg-white text-[#0A7E7E] font-semibold active:bg-white/80 px-3 py-2 rounded-lg">
            <Icon d={ICONS.globe} className="w-4 h-4" /> View website
          </a>
          <button onClick={handleLogout} aria-label="Logout" className="flex items-center gap-1.5 text-sm bg-white/15 active:bg-white/25 px-3 py-2 rounded-lg">
            <Icon d={ICONS.logout} className="w-4 h-4" /> <span className="hidden min-[400px]:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 pb-28">
        {loadingData && products.length === 0 && videos.length === 0 && (
          <div className="flex justify-center py-10 text-[#0A7E7E]"><Spinner /></div>
        )}

        {/* ---------- OVERVIEW ---------- */}
        {tab === 'overview' && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold">Overview</h2>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setTab('products')} className="bg-white rounded-2xl p-4 text-left shadow-sm border border-gray-100 active:scale-[0.98] transition">
                <div className="w-10 h-10 rounded-xl bg-[#0A7E7E]/10 text-[#0A7E7E] flex items-center justify-center mb-3"><Icon d={ICONS.box} /></div>
                <p className="text-3xl font-bold">{products.length}</p>
                <p className="text-sm text-gray-500">Products</p>
              </button>
              <button onClick={() => setTab('videos')} className="bg-white rounded-2xl p-4 text-left shadow-sm border border-gray-100 active:scale-[0.98] transition">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center mb-3"><Icon d={ICONS.video} /></div>
                <p className="text-3xl font-bold">{videos.length}</p>
                <p className="text-sm text-gray-500">YouTube videos</p>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => { setTab('products'); openProductSheet(null); }} className={primaryBtn}>
                <Icon d={ICONS.plus} className="w-4 h-4" /> Add product
              </button>
              <button onClick={() => { setTab('videos'); openVideoSheet(null); }} className="inline-flex items-center justify-center gap-2 bg-white text-[#0A7E7E] border border-[#0A7E7E]/30 font-semibold px-5 py-3 rounded-xl active:scale-[0.98] transition">
                <Icon d={ICONS.plus} className="w-4 h-4" /> Add video
              </button>
            </div>

            <section>
              <h3 className="font-semibold mb-2">Recent products</h3>
              {products.length === 0 ? (
                <p className="text-sm text-gray-400 bg-white rounded-xl p-4 border border-gray-100">No products yet.</p>
              ) : (
                <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-100">
                  {products.slice(0, 3).map((p) => (
                    <div key={p.id} className="flex items-center gap-3 p-3">
                      <img src={p.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover bg-gray-100" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{p.name}</p>
                        {p.price && <p className="text-sm text-[#0A7E7E]">{formatPrice(p.price)}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ---------- PRODUCTS ---------- */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Products <span className="text-sm font-normal text-gray-400">({products.length})</span></h2>
              <button onClick={() => openProductSheet(null)} className={`${primaryBtn} !py-2.5 !px-4 text-sm`}>
                <Icon d={ICONS.plus} className="w-4 h-4" /> Add
              </button>
            </div>
            {products.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-400">
                <Icon d={ICONS.box} className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No products yet. Tap “Add” to create one.</p>
              </div>
            ) : (
              products.map((p) => (
                <article key={p.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <img src={p.imageUrl} alt={p.name} className="w-full h-48 object-cover bg-gray-100" />
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-base">{p.name}</h3>
                      {p.price && <span className="shrink-0 text-[#0A7E7E] font-bold">{formatPrice(p.price)}</span>}
                    </div>
                    {p.description && <p className="text-sm text-gray-500 mt-1 line-clamp-3 whitespace-pre-line">{p.description}</p>}
                    <div className="grid grid-cols-2 gap-2 mt-4">
                      <button onClick={() => openProductSheet(p)} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gray-100 text-gray-800 font-medium text-sm active:bg-gray-200">
                        <Icon d={ICONS.edit} className="w-4 h-4" /> Edit
                      </button>
                      <button onClick={() => deleteProduct(p)} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-50 text-red-600 font-medium text-sm active:bg-red-100">
                        <Icon d={ICONS.trash} className="w-4 h-4" /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* ---------- VIDEOS ---------- */}
        {tab === 'videos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Videos <span className="text-sm font-normal text-gray-400">({videos.length})</span></h2>
              <button onClick={() => openVideoSheet(null)} className={`${primaryBtn} !py-2.5 !px-4 text-sm`}>
                <Icon d={ICONS.plus} className="w-4 h-4" /> Add
              </button>
            </div>
            {videos.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-400">
                <Icon d={ICONS.video} className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No videos yet. Tap “Add” and paste a YouTube link.</p>
              </div>
            ) : (
              videos.map((v) => (
                <article key={v.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="relative aspect-video bg-black">
                    {playing === v.id ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0`}
                        title={v.title || 'YouTube video'}
                        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="absolute inset-0 w-full h-full"
                      />
                    ) : (
                      <button onClick={() => setPlaying(v.id)} className="absolute inset-0 w-full h-full" aria-label="Play video">
                        <img src={ytThumb(v.youtubeId)} alt="" className="w-full h-full object-cover" />
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="w-14 h-14 rounded-full bg-black/60 flex items-center justify-center text-white">
                            <svg className="w-7 h-7 ml-0.5" viewBox="0 0 24 24" fill="currentColor"><path d={ICONS.play} /></svg>
                          </span>
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-base">{v.title || <span className="text-gray-400 italic font-normal">Untitled video</span>}</h3>
                    <p className="text-xs text-gray-400 truncate mt-0.5">{v.url}</p>
                    <div className="grid grid-cols-2 gap-2 mt-4">
                      <button onClick={() => openVideoSheet(v)} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gray-100 text-gray-800 font-medium text-sm active:bg-gray-200">
                        <Icon d={ICONS.edit} className="w-4 h-4" /> Edit
                      </button>
                      <button onClick={() => deleteVideo(v)} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-50 text-red-600 font-medium text-sm active:bg-red-100">
                        <Icon d={ICONS.trash} className="w-4 h-4" /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </main>

      {/* Bottom navigation (thumb-friendly) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-gray-200 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-2xl mx-auto grid grid-cols-3">
          {tabs.map((t) => (
            <button
              key={t.id} onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${tab === t.id ? 'text-[#0A7E7E]' : 'text-gray-400'}`}
            >
              <Icon d={t.icon} className="w-6 h-6" />
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Product sheet */}
      {productSheet.open && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50" onClick={closeProductSheet}>
          <form
            onSubmit={saveProduct} onClick={(e) => e.stopPropagation()}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{productSheet.editing ? 'Edit product' : 'Add product'}</h2>
              <button type="button" onClick={closeProductSheet} aria-label="Close" className="p-2 -mr-2 text-gray-500"><Icon d={ICONS.close} /></button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Image</label>
              <button type="button" onClick={() => fileRef.current?.click()} className="w-full border-2 border-dashed border-gray-200 rounded-xl overflow-hidden active:border-[#0A7E7E]/50">
                {pPreview ? (
                  <img src={pPreview} alt="Preview" className="w-full h-48 object-cover" />
                ) : (
                  <div className="py-8 text-gray-400 flex flex-col items-center gap-1">
                    <Icon d={ICONS.image} className="w-9 h-9" />
                    <span className="text-sm">Tap to choose a photo</span>
                  </div>
                )}
              </button>
              {pPreview && <button type="button" onClick={() => fileRef.current?.click()} className="mt-2 text-sm text-[#0A7E7E] font-medium">Change image</button>}
              <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
              <input value={pName} onChange={(e) => setPName(e.target.value)} className={inputCls} placeholder="e.g. Motolock GPS Tracker" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
              <textarea value={pDesc} onChange={(e) => setPDesc(e.target.value)} rows={4} className={inputCls} placeholder="Short details about the product" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Price (Taka)</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-500 font-semibold pointer-events-none">৳</span>
                <input value={pPrice} onChange={(e) => setPPrice(e.target.value.replace(/[^\d.,]/g, ''))} inputMode="decimal" className={`${inputCls} pl-9`} placeholder="1850" />
              </div>
            </div>

            {pError && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{pError}</p>}

            <button type="submit" disabled={pSaving} className={`${primaryBtn} w-full`}>
              {pSaving ? <><Spinner /> Saving…</> : productSheet.editing ? 'Save changes' : 'Add product'}
            </button>
          </form>
        </div>
      )}

      {/* Video sheet */}
      {videoSheet.open && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50" onClick={() => setVideoSheet({ open: false, editing: null })}>
          <form
            onSubmit={saveVideo} onClick={(e) => e.stopPropagation()}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{videoSheet.editing ? 'Edit video' : 'Add YouTube video'}</h2>
              <button type="button" onClick={() => setVideoSheet({ open: false, editing: null })} aria-label="Close" className="p-2 -mr-2 text-gray-500"><Icon d={ICONS.close} /></button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">YouTube link</label>
              <input value={vUrl} onChange={(e) => setVUrl(e.target.value)} inputMode="url" autoCapitalize="none" className={inputCls} placeholder="https://youtu.be/…" required />
              <p className="text-xs text-gray-400 mt-1">Paste a normal, short, or Shorts link.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Title <span className="text-gray-400 font-normal">(optional)</span></label>
              <input value={vTitle} onChange={(e) => setVTitle(e.target.value)} className={inputCls} placeholder="e.g. How to install the tracker" />
            </div>
            {vError && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{vError}</p>}
            <button type="submit" disabled={vSaving} className={`${primaryBtn} w-full`}>
              {vSaving ? <><Spinner /> Saving…</> : videoSheet.editing ? 'Save changes' : 'Add video'}
            </button>
          </form>
        </div>
      )}

      {toast && (
        <div className={`fixed left-1/2 -translate-x-1/2 bottom-24 z-50 px-4 py-2.5 rounded-xl text-sm font-medium text-white shadow-lg ${toast.type === 'ok' ? 'bg-gray-900' : 'bg-red-600'}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
