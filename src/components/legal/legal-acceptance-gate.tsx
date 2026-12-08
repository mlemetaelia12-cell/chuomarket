'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { BookOpenCheck, CheckCircle2, LoaderCircle, ShieldCheck } from 'lucide-react';

type Status = 'checking' | 'guest' | 'accepted' | 'required' | 'unavailable';

export function LegalAcceptanceGate() {
  const locale = useLocale();
  const pathname = usePathname();
  const sw = locale === 'sw';
  const [status, setStatus] = useState<Status>('checking');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const normalizedPathname = pathname.replace(/^\/(en|sw)(?=\/|$)/, '') || '/';
  const publicPage = normalizedPathname === '/terms'
    || normalizedPathname === '/privacy'
    || normalizedPathname === '/login'
    || normalizedPathname === '/signup';

  const checkStatus = useCallback(async () => {
    if (publicPage) {
      setStatus('guest');
      return;
    }

    setStatus('checking');
    try {
      const response = await fetch('/api/legal/acceptance', { cache: 'no-store' });
      if (response.status === 401) {
        setStatus('guest');
        return;
      }
      if (!response.ok) throw new Error('status_unavailable');
      const result = await response.json() as { accepted?: boolean };
      setStatus(result.accepted ? 'accepted' : 'required');
      setError('');
    } catch {
      setStatus('unavailable');
    }
  }, [publicPage]);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  async function accept() {
    if (!checked || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/legal/acceptance', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ termsAccepted: true, privacyAccepted: true }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; accepted?: boolean };
      if (!response.ok || !result.accepted) {
        throw new Error(result.error || 'acceptance_failed');
      }
      setStatus('accepted');
    } catch {
      setError(sw
        ? 'Hatukuweza kuhifadhi makubaliano yako. Jaribu tena.'
        : 'We could not save your acceptance. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (publicPage || status === 'guest' || status === 'accepted') return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/65 px-3 py-5 backdrop-blur-md">
      <section
        aria-labelledby="legal-gate-title"
        aria-modal="true"
        className="flex max-h-[92svh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-2xl"
        role="dialog"
      >
        <div className="relative isolate overflow-hidden bg-gradient-to-br from-[#0b1d42] via-[#173b78] to-[#7d246f] px-5 py-5 text-white sm:px-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 -z-10 size-48 rounded-full bg-pink-400/25 blur-3xl" />
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-pink-200">CHUOBASKET · YOUR RIGHTS</p>
              <h1 className="mt-1 text-xl font-black" id="legal-gate-title">
                {sw ? 'Kabla hujaendelea' : 'Before you continue'}
              </h1>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-white/75">
            {sw
              ? 'Tumesasisha masharti ya huduma na sera ya faragha. Tafadhali zisome na ukubali ili kuendelea kutumia ChuoBasket.'
              : 'We have published our Terms of Service and Privacy Policy. Please review and accept both documents to continue using ChuoBasket.'}
          </p>
        </div>

        <div className="min-h-0 space-y-3 overflow-y-auto p-5 sm:p-7">
          {status === 'checking' ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
              <LoaderCircle className="size-4 animate-spin" />
              {sw ? 'Inakagua hali ya makubaliano…' : 'Checking your agreement…'}
            </div>
          ) : status === 'unavailable' ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
              {sw ? 'Hatuwezi kuthibitisha hali ya makubaliano yako kwa sasa. Jaribu tena ili kuendelea.' : 'We cannot verify your agreement right now. Please retry to continue.'}
              <button className="mt-3 block rounded-xl bg-amber-900 px-4 py-2 font-bold text-white" onClick={() => void checkStatus()} type="button">
                {sw ? 'Jaribu tena' : 'Retry'}
              </button>
            </div>
          ) : (
            <>
              <Link className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3 transition hover:border-blue-300 hover:bg-blue-50/50" href="/terms">
                <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpenCheck className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-slate-900">{sw ? 'Masharti ya Huduma' : 'Terms of Service'}</span>
                  <span className="mt-1 block text-[10px] text-slate-500">{sw ? 'Sheria za akaunti, matangazo, mawasiliano na matumizi ya soko.' : 'Rules for accounts, listings, messages and marketplace use.'}</span>
                </span>
                <span className="text-[10px] font-bold text-blue-700">{sw ? 'Soma' : 'Read'}</span>
              </Link>
              <Link className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3 transition hover:border-pink-300 hover:bg-pink-50/50" href="/privacy">
                <span className="flex size-10 items-center justify-center rounded-xl bg-pink-50 text-pink-700"><ShieldCheck className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-slate-900">{sw ? 'Sera ya Faragha' : 'Privacy Policy'}</span>
                  <span className="mt-1 block text-[10px] text-slate-500">{sw ? 'Jinsi tunavyotumia, kuhifadhi na kulinda taarifa zako.' : 'How we collect, use, store and protect your information.'}</span>
                </span>
                <span className="text-[10px] font-bold text-pink-700">{sw ? 'Soma' : 'Read'}</span>
              </Link>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-4">
                <input checked={checked} className="mt-0.5 size-4 accent-pink-600" onChange={(event) => setChecked(event.target.checked)} type="checkbox" />
                <span className="text-xs leading-5 text-slate-700">
                  {sw
                    ? 'Nimesoma na nakubali Masharti ya Huduma na Sera ya Faragha ya ChuoBasket.'
                    : 'I have read and agree to the ChuoBasket Terms of Service and Privacy Policy.'}
                </span>
              </label>
              {error && <p className="text-xs text-rose-700" role="alert">{error}</p>}
              <button
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#153a78] via-[#85346f] to-[#b92f83] px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-pink-900/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                disabled={!checked || busy}
                onClick={() => void accept()}
                type="button"
              >
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                {busy ? (sw ? 'Inahifadhi…' : 'Saving…') : (sw ? 'Kubali na endelea' : 'Accept and continue')}
              </button>
              <p className="text-center text-[9px] leading-4 text-slate-400">
                {sw ? 'Unaweza kufungua nyaraka hizi tena wakati wowote kupitia Safety & Help.' : 'You can review these documents again at any time from Safety & Help.'}
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
