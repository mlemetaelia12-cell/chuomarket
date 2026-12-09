'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { SocialTabs } from '@/components/navigation/social-tabs';
import { MessageCircle, Package, Search, ShieldCheck } from 'lucide-react';

type Conversation = {
  id: string;
  listingId: string | null;
  wantedProductId: string | null;
  isWanted: boolean;
  listingTitle: string;
  listingPriceTsh: number;
  listingStatus: string;
  listingReserved: boolean;
  counterpartUsername: string;
  lastMessage: string | null;
  lastMessageAt: string | Date | null;
  updatedAt: string | Date;
  unreadCount: number;
};

const conversationCache = new Map<string, Conversation[]>();

export function MessagesInbox({ viewerId }: { viewerId: string }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [rows, setRows] = useState<Conversation[]>(() => conversationCache.get(viewerId) ?? []);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(() => !conversationCache.has(viewerId));
  const [error, setError] = useState('');
  const requestInFlight = useRef(false);

  const load = useCallback(async (quiet = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (!quiet && !conversationCache.has(viewerId)) setLoading(true);
    try {
      const response = await fetch('/api/messages/conversations', { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      const data = await response.json() as { conversations: Conversation[] };
      conversationCache.set(viewerId, data.conversations);
      setRows(data.conversations);
      setError('');
    } catch {
      setError(sw ? 'Imeshindikana kupakia mazungumzo.' : 'Could not load conversations.');
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, [sw, viewerId]);

  useEffect(() => {
    void load(conversationCache.has(viewerId));
    const timer = window.setInterval(() => void load(true), 60_000);
    const refreshWhenActive = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    document.addEventListener('visibilitychange', refreshWhenActive);
    window.addEventListener('focus', refreshWhenActive);
    window.addEventListener('online', refreshWhenActive);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenActive);
      window.removeEventListener('focus', refreshWhenActive);
      window.removeEventListener('online', refreshWhenActive);
    };
  }, [load, viewerId]);

  const visible = useMemo(() => rows.filter((row) => {
    const matches = `${row.counterpartUsername} ${row.listingTitle}`.toLowerCase().includes(query.toLowerCase());
    return matches && (filter === 'all' || row.unreadCount > 0);
  }), [rows, query, filter]);

  return (
    <main className="mx-auto flex h-[calc(100svh-236px)] min-h-[380px] max-w-5xl flex-col gap-3 px-3 pb-1 pt-3 sm:h-[calc(100svh-244px)] sm:min-h-[460px] sm:px-5 sm:pt-5">
      <header className="relative isolate overflow-hidden rounded-[24px] bg-gradient-to-br from-[#064f4a] via-[#087c69] to-[#64285f] p-5 text-white shadow-xl sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-emerald-300/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-60 rounded-full bg-pink-400/20 blur-3xl" />
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-50"><MessageCircle className="size-5" /></span>
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-100">CHUOBASKET · CAMPUS CHAT</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{sw ? 'Ujumbe wako' : 'Your messages'}</h1>
          </div>
        </div>
        <p className="mt-3 max-w-xl text-xs leading-5 text-white/65 sm:text-sm">
          {sw ? 'Zungumza na wanunuzi na wauzaji kuhusu bidhaa husika, sehemu moja.' : 'Talk to buyers and sellers about the exact item, all in one place.'}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2 px-1">
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-600">{rows.length} {sw ? 'mazungumzo' : 'conversations'}</span>
        <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-800">{rows.reduce((sum, row) => sum + row.unreadCount, 0)} {sw ? 'ujumbe mpya' : 'unread messages'}</span>
      </div>
      <SocialTabs active="messages" />

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm">
        <div className="shrink-0 border-b border-slate-100 bg-white p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                aria-label={sw ? 'Tafuta mazungumzo' : 'Search conversations'}
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#f0f2f5] pl-10 pr-3 text-sm outline-none transition focus:border-[#00a884] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                onChange={(event) => setQuery(event.target.value)}
                placeholder={sw ? 'Tafuta mtu au bidhaa…' : 'Search people or products…'}
                value={query}
              />
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button className={`rounded-lg px-4 py-2 transition ${filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`} onClick={() => setFilter('all')} type="button">{sw ? 'Zote' : 'All'}</button>
              <button className={`rounded-lg px-4 py-2 transition ${filter === 'unread' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`} onClick={() => setFilter('unread')} type="button">{sw ? 'Hazijasomwa' : 'Unread'}</button>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {error && <p className="m-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700" role="alert">{error}</p>}
        {loading ? (
          <div className="space-y-3 p-4" aria-label={sw ? 'Inapakia ujumbe' : 'Loading messages'} aria-busy="true">
            {[0,1,2,3].map((item) => <div className="flex animate-pulse items-center gap-3" key={item}><div className="size-12 rounded-2xl bg-slate-100" /><div className="flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-slate-100" /><div className="h-3 w-2/3 rounded bg-slate-100" /></div></div>)}
          </div>
        ) : visible.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {visible.map((row) => (
              <Link className="group flex min-w-0 items-center gap-3 px-3 py-4 transition hover:bg-emerald-50/50 focus-visible:bg-emerald-50/60 focus-visible:outline-none sm:px-5" href={`/messages/${row.id}`} key={row.id}>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0b7668] to-[#147fba] text-lg font-black uppercase text-white shadow-sm">{row.counterpartUsername.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate text-sm font-extrabold text-slate-900">@{row.counterpartUsername}</span>{row.unreadCount > 0 && <span className="size-2 shrink-0 rounded-full bg-[#00a884]" />}</span>
                  <span className="mt-1 flex min-w-0 items-center gap-1 text-[10px] font-semibold text-[#008069]"><Package className="size-3 shrink-0" /><span className="truncate">{row.listingTitle}</span></span>
                  <span className="mt-1 block truncate text-xs text-slate-500">{row.lastMessage || (sw ? 'Mazungumzo yameanzishwa' : 'Conversation started')}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-2">
                  <span className="text-[10px] text-slate-400">{row.lastMessageAt ? new Date(row.lastMessageAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                  {row.unreadCount > 0 && <span className="flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 py-1 text-[9px] font-black text-white">{row.unreadCount}</span>}
                  <span className={`rounded-full px-2 py-1 text-[8px] font-extrabold uppercase ${row.isWanted ? 'bg-blue-50 text-blue-700' : row.listingStatus === 'sold' ? 'bg-slate-100 text-slate-500' : row.listingReserved ? 'bg-amber-50 text-amber-700' : row.listingStatus === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{row.isWanted ? (sw ? 'Ombi la bidhaa' : 'Wanted request') : row.listingStatus === 'sold' ? (sw ? 'Imeuzwa' : 'Sold') : row.listingReserved ? (sw ? 'Imehifadhiwa' : 'Reserved') : row.listingStatus === 'published' ? (sw ? 'Inapatikana' : 'Available') : (sw ? 'Haipatikani' : 'Unavailable')}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e7f8f3] text-[#008069]"><MessageCircle className="size-6" /></span>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">{sw ? 'Bado huna mazungumzo' : 'No conversations yet'}</h2>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">{sw ? 'Fungua bidhaa sokoni na ubonyeze “Chat with Seller” kuanza mazungumzo.' : 'Open a marketplace listing and select “Chat with Seller” to start a conversation.'}</p>
            <Link className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-blue-700" href="/"><Package className="size-4" />{sw ? 'Vinjari bidhaa' : 'Browse products'}</Link>
          </div>
        )}
        </div>
      </section>
      <p className="flex items-center justify-center gap-2 text-[10px] text-slate-400"><ShieldCheck className="size-3.5" />{sw ? 'Mazungumzo yako ni ya faragha kati ya washiriki.' : 'Your conversations are private to their participants.'}</p>
    </main>
  );
}
