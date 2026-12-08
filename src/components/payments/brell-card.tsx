'use client';

import { ArrowRight, CalendarDays, Sparkles } from 'lucide-react';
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
  freePlan?: boolean;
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
  freePlan = false,
}: BrellCardProps) {
  const locale = swahili ? 'sw-TZ' : 'en-TZ';

  return (
    <section className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(250px,.75fr)]">
      <div className="brell-card relative isolate min-w-0 overflow-hidden rounded-[28px] p-5 text-white shadow-[0_24px_70px_rgba(20,35,90,.28)] sm:p-7">
        <div aria-hidden="true" className="brell-card-orb brell-card-orb-one" />
        <div aria-hidden="true" className="brell-card-orb brell-card-orb-two" />
        <div aria-hidden="true" className="brell-card-grid" />
        <div aria-hidden="true" className="brell-card-shine" />

        <div className="relative flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="brell-card-mark"><span>B</span></span>
              <p className="text-[12px] font-black tracking-[0.22em]">BRELLCARD</p>
            </div>
            <p className="mt-2 text-[9px] font-bold tracking-[0.2em] text-white/55">CHUOBASKET MEMBERSHIP</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/25 bg-emerald-300/15 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-100 backdrop-blur-md">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_9px_rgba(110,231,183,.95)]" />
            {freePlan ? (swahili ? 'BURE' : 'FREE') : (swahili ? 'Inatumika' : 'Active')}
          </span>
        </div>

        <div className="relative mt-7 flex items-center justify-between">
          <div className="brell-card-chip" aria-label="BrellCard chip">
            <span /><span /><span /><span />
          </div>
          <div className="flex items-center gap-2 text-white/65">
            <Sparkles className="size-4 animate-pulse" />
            <span className="text-[9px] font-bold tracking-[0.2em]">MEMBER PASS</span>
          </div>
        </div>

        <div className="relative mt-6">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-100/65">
            {swahili ? 'KIFURUSHI CHAKO' : 'YOUR SUBSCRIPTION PACKAGE'}
          </p>
          <h2 className="mt-1.5 break-words text-2xl font-black tracking-tight drop-shadow-sm sm:text-3xl">{planName}</h2>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/15 pt-4 sm:grid-cols-3">
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{swahili ? 'IMEANZA' : 'STARTED'}</p>
            <p className="mt-1 truncate text-xs font-bold text-white/90">{freePlan ? '—' : startsAt.toLocaleDateString(locale)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{swahili ? 'INAISHA' : 'EXPIRES'}</p>
            <p className="mt-1 truncate text-xs font-bold text-white/90">{freePlan ? '—' : expiresAt.toLocaleDateString(locale)}</p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{swahili ? 'SIKU ZILIZOBAKI' : 'DAYS LEFT'}</p>
            <p className="mt-1 text-lg font-black leading-none text-cyan-100 tabular-nums">{freePlan ? '—' : daysRemaining}</p>
          </div>
        </div>

        <div className="relative mt-5">
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div className="brell-card-progress h-full rounded-full" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-[9px] font-semibold text-white/60">
            <span>{freePlan ? (swahili ? 'Hali ya akaunti' : 'Account status') : (swahili ? 'Muda uliobaki' : 'Remaining validity')}</span>
            <span className="text-cyan-100">{freePlan ? '—' : `${progress}%`}</span>
          </div>
        </div>

        <div className="relative mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-[9px] font-black tracking-[0.22em] text-white/75">BRELLCARD</span>
          <span className="text-[9px] font-semibold tracking-wider text-white/40">CHUOBASKET™</span>
        </div>
      </div>

      <aside className="flex min-w-0 flex-col justify-between rounded-[26px] border border-cyan-100 bg-gradient-to-br from-sky-50 via-white to-violet-50 p-4 shadow-sm sm:p-5">
        <div>
          <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-violet-100 text-sky-800">
            <CalendarDays className="size-5" />
          </span>
          <p className="mt-4 text-[9px] font-black uppercase tracking-[0.18em] text-sky-800">
            {swahili ? 'UHALALI WA KIFURUSHI' : 'PACKAGE VALIDITY'}
          </p>
          <p className="mt-1 text-3xl font-black tracking-tight text-slate-900 tabular-nums">{freePlan ? (swahili ? 'FREE' : 'FREE') : daysRemaining}</p>
          <p className="text-xs font-semibold text-slate-500">{freePlan ? (swahili ? 'Mpango wa bure' : 'Free plan') : (swahili ? 'siku zimebaki' : 'days remaining')}</p>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            {freePlan
              ? (swahili ? 'Unaweza kuona BrellCard yako bila kulipia. Chagua kifurushi ili kufungua manufaa ya ziada.' : 'Your BrellCard is visible at no cost. Choose a package to unlock additional benefits.')
              : (swahili ? 'BrellCard yako itaendelea kufanya kazi hadi tarehe ya mwisho iliyoandikwa kwenye kadi.' : 'Your BrellCard stays active until the expiry date shown on the card.')}
          </p>
        </div>
        {showRenew && (
          <Link className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-600 via-blue-600 to-violet-600 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-blue-500/20 transition hover:-translate-y-0.5 hover:shadow-lg" href="/plans">
            {renewLabel}<ArrowRight className="size-4" />
          </Link>
        )}
      </aside>
    </section>
  );
}
