'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, ChevronDown, Globe2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations('Navigation');
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);

  function changeLanguage(nextLocale: 'en' | 'sw') {
    setOpen(false);
    if (nextLocale === locale) return;
    const query = searchParams.toString();
    const href = query ? `${pathname}?${query}` : pathname;
    router.replace(href, { locale: nextLocale, scroll: false });
  }

  return (
    <div className="relative">
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('languageLabel')}
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600/20"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-cyan-50 to-blue-100 text-cyan-800"><Globe2 className="size-4" /></span>
        <span>{locale === 'sw' ? 'SW' : 'EN'}</span>
        <ChevronDown className={`size-3.5 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-[80] w-44 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15" role="menu">
          <p className="px-2.5 py-2 text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">{t('languageLabel')}</p>
          {([
            { code: 'en', label: t('english'), flag: 'EN' },
            { code: 'sw', label: t('swahili'), flag: 'SW' },
          ] as const).map((item) => (
            <button
              className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs font-bold transition hover:bg-slate-50 ${locale === item.code ? 'bg-cyan-50 text-cyan-900' : 'text-slate-600'}`}
              key={item.code}
              onClick={() => changeLanguage(item.code)}
              role="menuitem"
              type="button"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-[9px] font-black text-slate-600">{item.flag}</span>
              <span className="flex-1">{item.label}</span>
              {locale === item.code && <Check className="size-4 text-emerald-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
