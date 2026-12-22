'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { Archive, ArrowLeft, BellOff, MoreVertical, MessageCircle, Pin, Search, ShieldCheck } from 'lucide-react';
import { AppearanceControl } from '@/components/appearance/appearance-control';

type Conversation = {
  id: string;
  counterpartUsername: string;
  counterpartProfileImageUrl?: string | null;
  counterpartUniversity?: string | null;
  productTitles?: string;
  lastMessage: string | null;
  lastMessageAt: string | Date | null;
  updatedAt: string | Date;
  unreadCount: number;
  isPinned: boolean;
  isArchived: boolean;
  isMuted: boolean;
};

const conversationCache = new Map<string, Conversation[]>();

/** Turn raw auto-generated handles like `buildwebtz_45a3f2c1` into readable display names. */
function formatDisplayName(username: string): string {
  const raw = (username || '').trim();
  if (!raw) return 'User';
  let base = raw.replace(/[_\-.]+/g, ' ').trim();
  const segments = base.split(' ').filter(Boolean);
  const last = segments[segments.length - 1] ?? '';
  // Drop the long hex / numeric id suffix appended to generated usernames.
  if (segments.length > 1 && last.length >= 6 && /^[0-9a-f]+$/i.test(last)) segments.pop();
  base = segments.join(' ');
  base = base.replace(/\s*[0-9a-f]{6,}$/i, '').replace(/\s*\d{3,}$/, '').trim();
  if (!base) base = raw.replace(/[_\-.]+/g, ' ').trim() || raw;
  const readable = base.replace(/\b\w/g, (character) => character.toUpperCase());
  return readable.slice(0, 28) || raw;
}

function formatChatTime(value: string | Date | null, locale: string) {
  if (!value) return '';
  const date = new Date(value);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return locale === 'sw' ? 'Jana' : 'Yesterday';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date);
}

export function MessagesInbox({ viewerId }: { viewerId: string }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [rows, setRows] = useState<Conversation[]>(() => conversationCache.get(viewerId) ?? []);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'archived'>('all');
  const [menuId, setMenuId] = useState<string | null>(null);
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
      const ordered = [...data.conversations].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        const aTime = new Date(a.lastMessageAt ?? a.updatedAt).getTime();
        const bTime = new Date(b.lastMessageAt ?? b.updatedAt).getTime();
        return bTime - aTime;
      });
      conversationCache.set(viewerId, ordered);
      setRows(ordered);
      setError('');
    } catch {
      setError(sw ? 'Imeshindikana kupakia mazungumzo.' : 'Could not load chats.');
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
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 20000);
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
    const searchable = [row.counterpartUsername, row.counterpartUniversity ?? '', row.productTitles ?? ''].join(' ').toLowerCase();
    const matches = searchable.includes(query.trim().toLowerCase());
    const inView = filter === 'archived' ? row.isArchived : !row.isArchived && (filter === 'all' || row.unreadCount > 0);
    return matches && inView;
  }), [rows, query, filter]);

  const updateChatState = useCallback(async (id: string, action: 'pin' | 'unpin' | 'archive' | 'unarchive' | 'mute' | 'unmute') => {
    try {
      const response = await fetch(`/api/messages/conversations/${id}/state`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const result = await response.json().catch(() => ({})) as { state?: { isPinned: boolean; isArchived: boolean; isMuted: boolean }; error?: string };
      if (!response.ok || !result.state) throw new Error(result.error || 'state_update_failed');
      setRows((current) => current.map((row) => row.id === id ? { ...row, ...result.state } : row)
        .sort((a, b) => Number(b.isPinned) - Number(a.isPinned)));
      setError('');
      setMenuId(null);
    } catch {
      setError(sw ? 'Imeshindikana kuhifadhi mipangilio ya chat.' : 'Could not save chat settings.');
    }
  }, [sw]);

  const unreadTotal = rows.reduce((sum, row) => sum + row.unreadCount, 0);

  return (
    <div className="messages-inbox-root flex h-full min-h-0 w-full flex-col bg-white text-slate-900 dark:bg-[#101d30] dark:text-slate-100">
      <header className="messages-inbox-header shrink-0 border-b border-slate-100 bg-white px-4 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))] dark:border-slate-700 dark:bg-[#101d30] md:px-5 md:pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#059669]">CHUOBASKET</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A]">{sw ? 'Chats' : 'Chats'}</h1>
            <p className="mt-1 text-xs text-slate-500">{sw ? 'Mazungumzo yako yote sehemu moja' : 'All your conversations in one place'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <AppearanceControl compact />
            <Link aria-label={sw ? 'Rudi ChuoBasket' : 'Back to ChuoBasket'} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[10px] font-extrabold text-slate-600 shadow-sm transition hover:bg-slate-50 sm:px-3" href="/">
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">{sw ? 'Rudi sokoni' : 'Back to ChuoBasket'}</span>
              <span className="sm:hidden">{sw ? 'Rudi' : 'Back'}</span>
            </Link>
          </div>
        </div>
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label={sw ? 'Tafuta chats' : 'Search chats'}
            className="h-11 w-full rounded-2xl border border-transparent bg-[#f4f6f9] pl-10 pr-3 text-sm outline-none transition focus:border-[#d7e1f0] focus:bg-white focus:ring-4 focus:ring-[#102d5b]/5"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={sw ? 'Tafuta mtu…' : 'Search people…'}
            value={query}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-[#f4f6f9] p-1">
            <button
              aria-pressed={filter === 'all'}
              className={'rounded-lg px-3 py-2 text-[11px] font-bold transition ' + (filter === 'all' ? 'bg-white text-[#059669] shadow-sm' : 'text-slate-500')}
              onClick={() => setFilter('all')}
              type="button"
            >{sw ? 'Zote' : 'All'}</button>
            <button
              aria-pressed={filter === 'unread'}
              className={'rounded-lg px-3 py-2 text-[11px] font-bold transition ' + (filter === 'unread' ? 'bg-white text-[#059669] shadow-sm' : 'text-slate-500')}
              onClick={() => setFilter('unread')}
              type="button"
            >{sw ? 'Hazijasomwa' : 'Unread'}</button>
            <button
              aria-pressed={filter === 'archived'}
              className={'rounded-lg px-3 py-2 text-[11px] font-bold transition ' + (filter === 'archived' ? 'bg-white text-[#059669] shadow-sm' : 'text-slate-500')}
              onClick={() => setFilter('archived')}
              type="button"
            >{sw ? 'Zilizohifadhiwa' : 'Archived'}</button>
          </div>
          <span className="text-[10px] font-semibold text-slate-400">{unreadTotal} {sw ? 'mpya' : 'unread'}</span>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {error && (
          <div className="m-3 rounded-2xl border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700" role="alert">
            <p>{error}</p>
            <button className="mt-2 font-bold underline" onClick={() => void load()} type="button">{sw ? 'Jaribu tena' : 'Try again'}</button>
          </div>
        )}
        {loading ? (
          <div className="space-y-4 p-4" aria-busy="true" aria-label={sw ? 'Inapakia chats' : 'Loading chats'}>
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div className="flex animate-pulse items-center gap-3" key={item}>
                <div className="size-12 rounded-full bg-slate-100" />
                <div className="min-w-0 flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-slate-100" /><div className="h-3 w-2/3 rounded bg-slate-100" /></div>
              </div>
            ))}
          </div>
        ) : visible.length ? (
          <div className="divide-y divide-slate-100">
            {visible.map((row) => (
              <div className="messages-inbox-row relative flex min-h-[76px] items-center border-b border-slate-50 pr-2 transition hover:bg-[#f7f9fc] dark:border-slate-700 dark:hover:bg-[#20334b]" key={row.id}>
                <Link aria-label={sw ? 'Angalia wasifu wa muuzaji' : 'View seller profile'} className="relative ml-4 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#059669] to-[#047857] text-base font-black uppercase text-white focus-visible:outline-none md:ml-5" href={'/seller/' + encodeURIComponent(row.counterpartUsername)} title={sw ? 'Fungua wasifu wa muuzaji' : 'Open seller profile'}>
                  {row.counterpartProfileImageUrl
                    ? <Image alt="" className="size-full object-cover" height={48} src={row.counterpartProfileImageUrl} unoptimized width={48} />
                    : row.counterpartUsername.charAt(0)}
                  {row.unreadCount > 0 && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-[#059669]" />}
                </Link>
                <Link className="group flex min-w-0 flex-1 items-center gap-3 px-3 py-3 focus-visible:outline-none md:px-4" href={'/messages/' + row.id}>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="messages-inbox-name truncate text-[13px] font-extrabold text-slate-900 dark:text-slate-100" title={'@' + row.counterpartUsername}>{formatDisplayName(row.counterpartUsername)}</span>
                        {row.counterpartUniversity && <span className="shrink-0 whitespace-nowrap rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[9px] font-bold text-slate-500 dark:border-slate-600 dark:bg-[#1b2c42] dark:text-slate-300">{row.counterpartUniversity}</span>}
                        {row.isPinned && <Pin className="size-3 shrink-0 text-[#c28a12]" />}
                        {row.isMuted && <BellOff className="size-3 shrink-0 text-slate-400" />}
                      </span>
                      <span className={'shrink-0 text-[10px] ' + (row.unreadCount > 0 ? 'font-bold text-[#059669]' : 'text-slate-400')}>{formatChatTime(row.lastMessageAt ?? row.updatedAt, locale)}</span>
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2">
                      <span className={'messages-inbox-preview min-w-0 truncate text-xs ' + (row.unreadCount > 0 ? 'font-semibold text-slate-700 dark:text-slate-200' : 'text-slate-500 dark:text-slate-300')}>
                        {row.lastMessage || (sw ? 'Mazungumzo yameanza' : 'Conversation started')}
                      </span>
                      {row.unreadCount > 0 && <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-[#059669] px-1.5 py-1 text-[9px] font-black text-white">{row.unreadCount}</span>}
                    </span>
                  </span>
                </Link>
                <div className="relative shrink-0">
                  <button aria-label={sw ? 'Chaguo za chat' : 'Chat options'} aria-expanded={menuId === row.id} className="flex size-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-100" onClick={() => setMenuId((current) => current === row.id ? null : row.id)} type="button">
                    <MoreVertical className="size-4" />
                  </button>
                  {menuId === row.id && (
                    <div className="absolute right-0 top-10 z-30 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                      <button className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void updateChatState(row.id, row.isPinned ? 'unpin' : 'pin')} type="button">
                        <Pin className="size-3.5" />{row.isPinned ? (sw ? 'Ondoa pin' : 'Unpin chat') : (sw ? 'Pin juu' : 'Pin chat')}
                      </button>
                      <button className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void updateChatState(row.id, row.isArchived ? 'unarchive' : 'archive')} type="button">
                        <Archive className="size-3.5" />{row.isArchived ? (sw ? 'Rudisha kwenye Chats' : 'Unarchive chat') : (sw ? 'Archive chat' : 'Archive chat')}
                      </button>
                      <button className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void updateChatState(row.id, row.isMuted ? 'unmute' : 'mute')} type="button">
                        <BellOff className="size-3.5" />{row.isMuted ? (sw ? 'Washa taarifa' : 'Unmute chat') : (sw ? 'Nyamazisha chat' : 'Mute chat')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#f3f6fb] text-[#102d5b]"><MessageCircle className="size-6" /></span>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">{sw ? 'Bado huna chats' : 'No chats yet'}</h2>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-slate-500">{sw ? 'Fungua bidhaa sokoni na uwasiliane na muuzaji ili kuanza mazungumzo.' : 'Open a marketplace listing and contact the seller to start a conversation.'}</p>
            <Link className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-[#059669] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#047857]" href="/">{sw ? 'Vinjari bidhaa' : 'Browse products'}</Link>
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-center gap-2 border-t border-slate-100 px-3 py-2 text-[9px] text-slate-400">
        <ShieldCheck className="size-3.5 text-emerald-600" />{sw ? 'Mazungumzo ni ya faragha kwa washiriki.' : 'Conversations are private to their participants.'}
      </div>
    </div>
  );
}
