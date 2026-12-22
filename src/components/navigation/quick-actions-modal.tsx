'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BookMarked,
  BookOpen,
  ChevronRight,
  ClipboardList,
  HandCoins,
  Heart,
  House,
  MessageCircle,
  Search,
  ShoppingBag,
  Tag,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';

type Props = {
  open: boolean;
  onClose: () => void;
};

const createActions = [
  { href: '/sell', label: 'Sell an Item', hint: 'List a product on campus', Icon: ShoppingBag, tone: 'bg-brand-700 text-white' },
  { href: '/library/upload', label: 'Upload Notes', hint: 'Share notes and past papers', Icon: BookOpen, tone: 'bg-[#2563EB] text-white' },
  { href: '/rooms/new', label: 'Post a Room', hint: 'Hostels and roommates', Icon: House, tone: 'bg-[#EA580C] text-white' },
] as const;

type ActivityAction = {
  href: string;
  label: string;
  hint: string;
  Icon: LucideIcon;
  tone: string;
  badge?: boolean;
};

const activityActions: ActivityAction[] = [
  { href: '/messages', label: 'Messages', hint: 'Chat with buyers and sellers', Icon: MessageCircle, tone: 'bg-[#2563EB] text-white', badge: true },
  { href: '/wanted', label: 'Wanted Products', hint: 'Browse student requests', Icon: Tag, tone: 'bg-[#7C3AED] text-white' },
  { href: '/wanted/mine', label: 'My Requests', hint: 'Items you are looking for', Icon: ClipboardList, tone: 'bg-[#0891B2] text-white' },
  { href: '/wanted/offers', label: 'My Offers', hint: 'Offers sent and received', Icon: HandCoins, tone: 'bg-[#EA580C] text-white' },
  { href: '/alerts', label: 'Campus Alerts', hint: 'Deadlines and notices', Icon: BellRing, tone: 'bg-[#DC2626] text-white' },
  { href: '/community', label: 'Student Clubs', hint: 'Campus groups and forums', Icon: Users, tone: 'bg-[#4F46E5] text-white' },
  { href: '/favorites', label: 'Saved Items', hint: 'Products you kept for later', Icon: Heart, tone: 'bg-[#0F172A] text-white' },
  { href: '/library', label: 'Notes Library', hint: 'Notes and past papers', Icon: BookMarked, tone: 'bg-[#059669] text-white' },
];

/** Grouped Quick Actions launcher — desktop command modal, mobile bottom sheet. */
export function QuickActionsModal({ open, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/messages/conversations', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: unknown) => {
        if (!active || !data || typeof data !== 'object') return;
        const list = (data as { conversations?: unknown }).conversations;
        if (!Array.isArray(list)) return;
        const total = list.reduce((sum: number, item: unknown) => {
          const count = (item as { unreadCount?: unknown; unread?: unknown });
          const value = Number(count?.unreadCount ?? count?.unread ?? 0);
          return sum + (Number.isFinite(value) ? value : 0);
        }, 0);
        setUnread(total);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [open]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const match = (item: { label: string; hint: string }) =>
      !term || item.label.toLowerCase().includes(term) || item.hint.toLowerCase().includes(term);
    return {
      create: createActions.filter(match),
      activity: activityActions.filter(match),
    };
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/45 backdrop-blur-sm md:items-center md:p-6"
      onMouseDown={onClose}
    >
      <div
        aria-label="Quick Actions"
        aria-modal="true"
        className="max-h-[75vh] w-full overflow-y-auto rounded-t-3xl border border-divider bg-white px-5 pb-28 pt-4 shadow-2xl md:max-h-[85vh] md:max-w-[640px] md:rounded-2xl md:p-6"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-700">CHUOBASKET™</p>
            <h2 className="mt-1 text-lg font-black tracking-tight text-ink">Quick Actions</h2>
            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
              Jump anywhere or start a campus action
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-md border border-divider bg-canvas px-1.5 py-1 text-[9px] font-black uppercase tracking-wider text-slate-500 md:inline-flex">
              ESC
            </span>
            <button
              aria-label="Close quick actions"
              className="grid size-8 place-items-center rounded-lg border border-divider bg-white text-ink-muted transition hover:bg-canvas hover:text-ink"
              onClick={onClose}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        <label className="relative mt-4 block">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Search actions"
            className="h-10 w-full rounded-xl border border-divider bg-canvas pl-9 pr-3 text-xs font-medium text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:bg-white"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search actions (e.g. Sell, Notes, Room, Messages)..."
            value={query}
          />
        </label>

        {filtered.create.length > 0 && (
          <section className="mt-5">
            <h3 className="px-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
              Create &amp; post
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {filtered.create.map(({ href, label, hint, Icon, tone }) => (
                <Link
                  className="group flex flex-col gap-2 rounded-xl border border-divider bg-white p-2.5 transition hover:border-brand-300 hover:bg-brand-100/40"
                  href={href}
                  key={href}
                  onClick={onClose}
                >
                  <span className={`grid size-8 place-items-center rounded-lg ${tone}`}>
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-[11px] font-extrabold leading-tight text-ink">{label}</span>
                  <span className="hidden text-[9px] font-medium leading-tight text-ink-muted sm:block">{hint}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {filtered.activity.length > 0 && (
          <section className="mt-5">
            <h3 className="px-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
              Activity &amp; inbox
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {filtered.activity.map(({ href, label, hint, Icon, tone, badge }) => (
                <Link
                  className="group flex items-center gap-2.5 rounded-xl border border-divider bg-white px-2.5 py-2 transition hover:border-brand-300 hover:bg-brand-100/40"
                  href={href}
                  key={href}
                  onClick={onClose}
                >
                  <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${tone}`}>
                    <Icon aria-hidden="true" className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-extrabold text-ink">{label}</span>
                    <span className="block truncate text-[9px] font-medium text-ink-muted">{hint}</span>
                  </span>
                  {badge && unread > 0 && (
                    <span className="rounded-full bg-brand-700 px-1.5 py-0.5 text-[9px] font-black text-white">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                  <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-slate-300" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {filtered.create.length === 0 && filtered.activity.length === 0 && (
          <p className="py-10 text-center text-xs font-semibold text-ink-muted">
            No action matches “{query.trim()}”.
          </p>
        )}
      </div>
    </div>
  );
}
