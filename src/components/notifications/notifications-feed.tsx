'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { BellRing, CheckCheck, MessageCircle, Package, Tag, ShieldCheck } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { SocialTabs } from '@/components/navigation/social-tabs';

type Notice = {
  id: string;
  kind: string;
  title: string;
  message: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

function NoticeIcon({ kind }: { kind: string }) {
  if (kind === 'message') return <MessageCircle className="size-5" />;
  if (kind === 'price_drop') return <Tag className="size-5" />;
  if (kind === 'safety') return <ShieldCheck className="size-5" />;
  return <Package className="size-5" />;
}

const notificationCache = new Map<string, Notice[]>();

export function NotificationsFeed({ viewerId }: { viewerId: string }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [rows, setRows] = useState<Notice[]>(() => notificationCache.get(viewerId) ?? []);
  const [loading, setLoading] = useState(() => !notificationCache.has(viewerId));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet && !notificationCache.has(viewerId)) setLoading(true);
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      const data = await response.json() as { notifications: Notice[] };
      notificationCache.set(viewerId, data.notifications);
      setRows(data.notifications);
    } catch {
      setError(sw ? 'Imeshindikana kupakia taarifa.' : 'Could not load updates.');
    } finally {
      setLoading(false);
    }
  }, [sw, viewerId]);

  useEffect(() => {
    void load(notificationCache.has(viewerId));
    const timer = window.setInterval(() => void load(true), 20000);
    return () => window.clearInterval(timer);
  }, [load, viewerId]);

  async function markRead(id?: string) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (!response.ok) throw new Error('mark_read_failed');
      setRows((current) => {
        const next = current.map((row) => !id || row.id === id ? { ...row, readAt: new Date().toISOString() } : row);
        notificationCache.set(viewerId, next);
        return next;
      });
    } catch {
      setError(sw ? 'Imeshindikana kusasisha taarifa.' : 'Could not update notifications.');
    } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto flex h-[calc(100svh-236px)] min-h-[380px] max-w-4xl flex-col gap-3 px-3 pb-1 pt-3 sm:h-[calc(100svh-244px)] sm:min-h-[460px] sm:px-5 sm:pt-5">
      <header className="relative isolate overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0d214c] via-[#28458a] to-[#9b347e] p-5 text-white shadow-xl sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-cyan-300/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/4 -z-10 size-60 rounded-full bg-pink-400/25 blur-3xl" />
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-cyan-100"><BellRing className="size-5" /></span>
          <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-200">CHUOBASKET · UPDATES</p><h1 className="mt-1 text-2xl font-black">{sw ? 'Taarifa zako' : 'Your updates'}</h1></div>
        </div>
        <p className="mt-3 text-xs leading-5 text-white/65">{sw ? 'Ujumbe, bidhaa mpya, punguzo la bei na taarifa za matangazo yako.' : 'Messages, new products, price drops and updates about your listings.'}</p>
      </header>
      <SocialTabs active="updates" />

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-white p-4"><h2 className="text-sm font-extrabold text-slate-900">{sw ? 'Shughuli za hivi karibuni' : 'Recent activity'}</h2><button className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-700 disabled:opacity-50" disabled={busy || rows.every((row) => row.readAt)} onClick={() => void markRead()} type="button"><CheckCheck className="size-4" />{sw ? 'Soma zote' : 'Mark all read'}</button></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {error && <p className="m-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700" role="alert">{error}</p>}
        {loading ? <div className="space-y-3 p-5">{[0,1,2].map((i) => <div className="h-16 animate-pulse rounded-xl bg-slate-100" key={i} />)}</div> : rows.length ? <div className="divide-y divide-slate-100">{rows.map((row) => {
          const content = <div className={`flex items-start gap-3 p-4 transition hover:bg-slate-50 ${row.readAt ? '' : 'bg-gradient-to-r from-violet-50/65 via-pink-50/60 to-white'}`}><span className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl ${row.readAt ? 'bg-slate-100 text-slate-500' : 'bg-gradient-to-br from-[#4b4fe5] via-[#a23bd1] to-[#e64999] text-white shadow-md shadow-pink-900/15'}`}><NoticeIcon kind={row.kind} /></span><span className="min-w-0 flex-1"><span className="block text-xs font-extrabold text-slate-900">{row.title.replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim()}</span><span className="mt-1 block text-xs leading-5 text-slate-600">{row.message.replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim()}</span><span className="mt-2 block text-[9px] text-slate-400">{new Date(row.createdAt).toLocaleString(locale)}</span></span>{!row.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-gradient-to-br from-violet-600 to-pink-500 shadow-sm" />}</div>;
          return row.href ? <Link href={row.href} key={row.id} onClick={() => { if (!row.readAt) void markRead(row.id); }}>{content}</Link> : <button className="w-full text-left" key={row.id} onClick={() => { if (!row.readAt) void markRead(row.id); }} type="button">{content}</button>;
        })}</div> : <div className="px-6 py-14 text-center"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><BellRing className="size-6" /></span><h2 className="mt-4 text-base font-extrabold text-slate-900">{sw ? 'Hakuna taarifa mpya' : 'You’re all caught up'}</h2><p className="mt-2 text-xs text-slate-500">{sw ? 'Taarifa mpya zitaonekana hapa.' : 'New updates will appear here.'}</p></div>}
        </div>
      </section>
    </main>
  );
}
