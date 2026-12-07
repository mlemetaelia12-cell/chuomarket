'use client';

import { ArrowRight, CalendarDays, CreditCard } from 'lucide-react';
import { Link } from '@/i18n/navigation';

type BrellCardProps = {
  planName: string;
  startsAt: Date;
  expiresAt: Date;
  daysRemaining: number;
  progress: number;
  swahili: boolean;
  renewLabel: string;
  showRenew?: boolean;
};

export function BrellCard({
  planName,
  startsAt,
  expiresAt,
  daysRemaining,
  progress,
  swahili,
  renewLabel,
  showRenew = true,
}: BrellCardProps) {
  const locale = swahili ? 'sw-TZ' : 'en-TZ';

  return (
    <section className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(250px,.75fr)]">
      <div className="relative isolate min-w-0 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#111A3D] via-[#39276F] to-[#96376F] p-5 text-white shadow-[0_22px_65px_rgba(55,35,100,.25)] sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-pink-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="pointer-events-none absolute right-20 top-1/3 size-28 rounded-full border border-white/10" />

        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-black tracking-[0.25em] text-amber-200">BRELL CARD</p>
            <p className="mt-1 text-[9px] font-bold tracking-[0.18em] text-white/55">CHUOBASKET MEMBERSHIP</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/25 bg-emerald-300/15 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-100">
            <span className="size-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,.9)]" />
            {swahili ? 'Inatumika' : 'Active'}
          </span>
        </div>

        <div className="relative mt-6 flex items-center gap-3">
          <div aria-hidden="true" className="grid h-9 w-12 grid-cols-2 overflow-hidden rounded-lg border border-amber-100/50 bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 p-1 shadow-inner">
            <span className="border-r border-b border-amber-900/25" />
            <span className="border-b border-amber-900/25" />
            <span className="border-r border-amber-900/25" />
            <span />
          </div>
          <CreditCard className="size-5 text-white/65" strokeWidth={1.5} />
          <span className="ml-auto text-[9px] font-bold tracking-[0.18em] text-white/45">BRELL • MEMBER PASS</span>
        </div>

        <div className="relative mt-5">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">
            {swahili ? 'KIFURUSHI CHAKO' : 'YOUR SUBSCRIPTION PACKAGE'}
          </p>
          <h2 className="mt-1.5 break-words text-2xl font-black tracking-tight sm:text-3xl">{planName}</h2>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/15 pt-4 sm:grid-cols-3">
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{swahili ? 'IMEANZA' : 'STARTED'}</p>
            <p className="mt-1 truncate text-xs font-bold text-white/90">{startsAt.toLocaleDateString(locale)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{swahili ? 'INAISHA' : 'EXPIRES'}</p>
            <p className="mt-1 truncate text-xs font-bold text-white/90">{expiresAt.toLocaleDateString(locale)}</p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{swahili ? 'SIKU ZILIZOBAKI' : 'DAYS LEFT'}</p>
            <p className="mt-1 text-lg font-black leading-none text-amber-200 tabular-nums">{daysRemaining}</p>
          </div>
        </div>

        <div className="relative mt-5">
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-pink-300 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-[9px] font-semibold text-white/60">
            <span>{swahili ? 'Muda uliobaki' : 'Remaining validity'}</span>
            <span className="text-amber-100">{progress}%</span>
          </div>
        </div>

        <div className="relative mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-[9px] font-black tracking-[0.22em] text-white/70">BRELL CARD</span>
          <span className="text-[9px] font-semibold tracking-wider text-white/40">CHUOBASKET™</span>
        </div>
      </div>

      <aside className="flex min-w-0 flex-col justify-between rounded-[26px] border border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-pink-50 p-4 shadow-sm sm:p-5">
        <div>
          <span className="flex size-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
            <CalendarDays className="size-5" />
          </span>
          <p className="mt-4 text-[9px] font-black uppercase tracking-[0.18em] text-amber-800">
            {swahili ? 'UHALALI WA KIFURUSHI' : 'PACKAGE VALIDITY'}
          </p>
          <p className="mt-1 text-3xl font-black tracking-tight text-slate-900 tabular-nums">{daysRemaining}</p>
          <p className="text-xs font-semibold text-slate-500">{swahili ? 'siku zimebaki' : 'days remaining'}</p>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            {swahili ? 'Brell Card yako itaendelea kufanya kazi hadi tarehe ya mwisho iliyoandikwa kwenye kadi.' : 'Your Brell Card stays active until the expiry date shown on the card.'}
          </p>
        </div>
        {showRenew && (
          <Link className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-pink-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-pink-500/15 transition hover:-translate-y-0.5" href="/plans">
            {renewLabel}<ArrowRight className="size-4" />
          </Link>
        )}
      </aside>
    </section>
  );
}
