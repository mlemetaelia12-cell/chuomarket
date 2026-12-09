'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { SocialTabs } from '@/components/navigation/social-tabs';
import { ArrowLeft, MessageCircle, Package, Search, ShieldCheck } from 'lucide-react';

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
    document.body.classList.add('messages-inbox-open');
    return () => document.body.classList.remove('messages-inbox-open');
  }, []);

  useEffect(() => {
    void load(conversationCache.has(viewerId));
    const timer = window.setInterval(() => void load(true), 15000);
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
    const matches = (row.counterpartUsername + ' ' + row.listingTitle).toLowerCase().includes(query.toLowerCase());
    return matches && (filter === 'all' || row.unreadCount > 0);
  }), [rows, query, filter]);

  const unreadTotal = rows.reduce((sum, row) => sum + row.unreadCount, 0);

  return (
    <main className="messages-inbox-shell fixed inset-0 z-[65] mx-auto flex h-[100dvh] min-h-0 w-full max-w-none flex-col overflow-hidden bg-[#f5f7f8] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-6">
        <Link aria-label={sw ? 'Rudi nyumbani' : 'Back home'} className="flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100" href="/">
          <ArrowLeft className="size-5" />
        </Link>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f8f3] text-[#008069]">
          <MessageCircle className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#008069]">CHUOBASKET · CAMPUS CHAT</p>
          <h1 className="truncate text-lg font-black tracking-tight text-slate-900">{sw ? 'Ujumbe wako' : 'Your messages'}</h1>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-extrabold text-emerald-800">
          {unreadTotal} {sw ? 'mpya' : 'unread'}
        </span>
      </header>

      <div className="flex shrink-0 items-center gap-2 px-3 pt-2.5 sm:px-6">
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-600">{rows.length} {sw ? 'mazungumzo' : 'chats'}</span>
        <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-800">{unreadTotal} {sw ? 'ujumbe haujasomwa' : 'unread messages'}</span>
      </div>

      <div className="shrink-0 px-3 pt-2 sm:px-6">
        <SocialTabs active="messages" />
      </div>

      <section className="mx-auto mt-2 flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden border-y border-slate-200 bg-white shadow-sm sm:mb-3 sm:rounded-[22px] sm:border sm:shadow-md">
        <div className="shrink-0 border-b border-slate-100 bg-white p-2.5 sm:p-3">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                aria-label={sw ? 'Tafuta mazungumzo' : 'Search conversations'}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#f0f2f5] pl-10 pr-3 text-sm outline-none transition focus:border-[#00a884] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                onChange={(event) => setQuery(event.target.value)}
                placeholder={sw ? 'Tafuta mtu au bidhaa…' : 'Search people or products…'}
                value={query}
              />
            </div>
            <div className="flex shrink-0 rounded-xl bg-slate-100 p-1 text-[10px] font-bold">
              <button className={'rounded-lg px-3 py-2 transition ' + (filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')} onClick={() => setFilter('all')} type="button">{sw ? 'Zote' : 'All'}</button>
              <button className={'rounded-lg px-3 py-2 transition ' + (filter === 'unread' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')} onClick={() => setFilter('unread')} type="button">{sw ? 'Mpya' : 'Unread'}</button>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {error && <p className="m-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700" role="alert">{error}</p>}
          {loading ? (
            <div className="space-y-3 p-4" aria-label={sw ? 'Inapakia ujumbe' : 'Loading messages'} aria-busy="true">
              {[0, 1, 2, 3, 4, 5].map((item) => <div className="flex animate-pulse items-center gap-3" key={item}><div className="size-10 rounded-full bg-slate-100" /><div className="flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-slate-100" /><div className="h-3 w-2/3 rounded bg-slate-100" /></div></div>)}
            </div>
          ) : visible.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {visible.map((row) => (
                <Link className="group flex min-h-[68px] min-w-0 items-center gap-3 px-3 py-2 transition hover:bg-emerald-50/50 focus-visible:bg-emerald-50/60 focus-visible:outline-none sm:px-5" href={'/messages/' + row.id} key={row.id}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0b7668] to-[#147fba] text-base font-black uppercase text-white shadow-sm">{row.counterpartUsername.charAt(0)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-xs font-extrabold text-slate-900">@{row.counterpartUsername}</span>
                      {row.unreadCount > 0 && <span className="size-2 shrink-0 rounded-full bg-[#00a884]" />}
                    </span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[10px] font-semibold text-[#008069]"><Package className="size-3 shrink-0" /><span className="truncate">{row.listingTitle}</span></span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">{row.lastMessage || (sw ? 'Mazungumzo yameanzishwa' : 'Conversation started')}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="text-[9px] text-slate-400">{row.lastMessageAt ? new Date(row.lastMessageAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    {row.unreadCount > 0 && <span className="flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 py-1 text-[9px] font-black text-white">{row.unreadCount}</span>}
                    <span className={'rounded-full px-2 py-0.5 text-[7px] font-extrabold uppercase ' + (row.isWanted ? 'bg-blue-50 text-blue-700' : row.listingStatus === 'sold' ? 'bg-slate-100 text-slate-500' : row.listingReserved ? 'bg-amber-50 text-amber-700' : row.listingStatus === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{row.isWanted ? (sw ? 'Ombi' : 'Wanted') : row.listingStatus === 'sold' ? (sw ? 'Imeuzwa' : 'Sold') : row.listingReserved ? (sw ? 'Imehifadhiwa' : 'Reserved') : row.listingStatus === 'published' ? (sw ? 'Inapatikana' : 'Available') : (sw ? 'Haipatikani' : 'Unavailable')}</span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e7f8f3] text-[#008069]"><MessageCircle className="size-6" /></span>
              <h2 className="mt-4 text-base font-extrabold text-slate-900">{sw ? 'Bado huna mazungumzo' : 'No conversations yet'}</h2>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">{sw ? 'Fungua bidhaa sokoni na ubonyeze “Chat with Seller” kuanza mazungumzo.' : 'Open a marketplace listing and select “Chat with Seller” to start a conversation.'}</p>
              <Link className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-blue-700" href="/"><Package className="size-4" />{sw ? 'Vinjari bidhaa' : 'Browse products'}</Link>
            </div>
          )}
        </div>
      </section>

      <p className="flex shrink-0 items-center justify-center gap-2 px-3 py-1.5 text-[9px] text-slate-400"><ShieldCheck className="size-3.5" />{sw ? 'Mazungumzo yako ni ya faragha kati ya washiriki.' : 'Your conversations are private to their participants.'}</p>
    </main>
  );
}
