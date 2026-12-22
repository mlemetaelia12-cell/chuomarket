'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clapperboard, House, Plus, ShoppingBag, UserRound, Users, X } from 'lucide-react';

import { Link, usePathname } from '@/i18n/navigation';
import { QuickActionsModal } from '@/components/navigation/quick-actions-modal';

const tabs = [
  { key: 'home', href: '/', Icon: House },
  { key: 'community', href: '/community', Icon: Users },
  { key: 'reels', href: '/reels', Icon: Clapperboard },
  { key: 'mine', href: '/mine', Icon: ShoppingBag },
  { key: 'me', href: '/me', Icon: UserRound },
] as const;

/** Floating pill navigation — mobile only; desktop uses the top navbar. */
export function BottomNavigation() {
  const t = useTranslations('Navigation');
  const pathname = usePathname();
  const [actionsOpen, setActionsOpen] = useState(false);

  function isActive(href: string) {
    return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
  }

  function tab(href: string, label: string, Icon: (typeof tabs)[number]['Icon']) {
    const active = isActive(href);
    return (
      <Link
        aria-current={active ? 'page' : undefined}
        className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 transition ${
          active ? 'text-brand-700' : 'text-slate-400'
        }`}
        href={href}
        key={href}
      >
        <Icon aria-hidden="true" className="size-[18px]" strokeWidth={active ? 2.4 : 1.9} />
        <span className="max-w-full truncate text-[9px] font-bold">{label}</span>
      </Link>
    );
  }

  return (
    <>
      <nav
        aria-label={t('mainNavigation')}
        className="fixed bottom-5 left-1/2 z-50 flex w-[min(360px,calc(100vw-28px))] -translate-x-1/2 items-center gap-0.5 rounded-full border border-divider bg-white/95 px-2 py-1.5 shadow-[0_12px_40px_rgba(15,23,42,0.16)] backdrop-blur-xl md:hidden"
      >
        {tab(tabs[0].href, t(tabs[0].key), tabs[0].Icon)}
        {tab(tabs[1].href, t(tabs[1].key), tabs[1].Icon)}

        <button
          aria-expanded={actionsOpen}
          aria-haspopup="dialog"
          aria-label={actionsOpen ? t('closeActions') : t('openActions')}
          className="mx-1 grid size-10 shrink-0 place-items-center rounded-full bg-brand-700 text-white shadow-md shadow-brand-700/30 transition active:scale-95"
          onClick={() => setActionsOpen((open) => !open)}
          type="button"
        >
          {actionsOpen ? <X aria-hidden="true" className="size-5" /> : <Plus aria-hidden="true" className="size-5" />}
        </button>

        {tab(tabs[2].href, t(tabs[2].key), tabs[2].Icon)}
        {tab(tabs[3].href, t(tabs[3].key), tabs[3].Icon)}
        {tab(tabs[4].href, t(tabs[4].key), tabs[4].Icon)}
      </nav>

      <QuickActionsModal onClose={() => setActionsOpen(false)} open={actionsOpen} />
    </>
  );
}
