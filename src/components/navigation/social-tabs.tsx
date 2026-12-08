'use client';

import { BellRing, MessageCircle } from 'lucide-react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';

type Props = { active: 'messages' | 'updates' };

export function SocialTabs({ active }: Props) {
  const locale = useLocale();
  const sw = locale === 'sw';

  const tabs = [
    { id: 'messages' as const, href: '/messages', label: 'Chats', Icon: MessageCircle },
    { id: 'updates' as const, href: '/notifications', label: sw ? 'Taarifa' : 'Updates', Icon: BellRing },
  ];

  return (
    <nav
      aria-label={sw ? 'Vichupo vya mawasiliano' : 'Communication tabs'}
      className="flex rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
    >
      {tabs.map(({ id, href, label, Icon }) => {
        const selected = active === id;
        return (
          <Link
            aria-current={selected ? 'page' : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors duration-150 ${selected ? 'bg-[#102D5B] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
            href={href}
            key={id}
            prefetch
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
