'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

import { Link } from '@/i18n/navigation';

type Props = {
  remaining: number;
  total: number;
  locale: 'en' | 'sw';
};

const STORAGE_KEY = 'chuobasket:founding-offer-dismissed';

/** Single-line dismissible announcement for the founding-member offer. */
export function FoundingOfferPill({ remaining, total, locale }: Props) {
  const sw = locale === 'sw';
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(STORAGE_KEY) !== '1');
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  return (
    <div className="flex items-center gap-2 rounded-full border border-brand-200 bg-brand-100/70 px-3 py-1.5 text-[11px] font-semibold text-brand-900 sm:px-4">
      <span aria-hidden="true">🎓</span>
      <p className="min-w-0 flex-1 truncate">
        <span className="font-extrabold">
          {sw ? 'Ofa ya Mwanachama Mwanzilishi:' : 'Founding Member Offer:'}
        </span>{' '}
        {sw
          ? `nafasi ${remaining} kati ya ${total} zimebaki — Orodhesha bidhaa 5 bure`
          : `${remaining} of ${total} free spots left — List 5 campus items free`}
      </p>
      <Link
        aria-label={sw ? 'Anza kuorodhesha bure' : 'Start listing for free'}
        className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-white transition hover:bg-brand-800"
        href="/sell"
      >
        <ArrowRight aria-hidden="true" className="size-3" />
      </Link>
      <button
        aria-label={sw ? 'Funga tangazo' : 'Dismiss announcement'}
        className="grid size-6 shrink-0 place-items-center rounded-full text-brand-800/60 transition hover:bg-white hover:text-brand-900"
        onClick={() => {
          setVisible(false);
          try {
            window.localStorage.setItem(STORAGE_KEY, '1');
          } catch {
            /* storage unavailable */
          }
        }}
        type="button"
      >
        <X aria-hidden="true" className="size-3" />
      </button>
    </div>
  );
}
