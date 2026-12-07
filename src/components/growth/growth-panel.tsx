'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Copy, Gift, Sparkles, Zap } from 'lucide-react';

export function GrowthPanel({
  username,
  points,
  featuredDaysCredit,
  listingIds,
}: {
  username: string;
  points: number;
  featuredDaysCredit: number;
  listingIds: { id: string; title: string }[];
}) {
  const t = useTranslations('Growth');
  const locale = useLocale();
  const [balance, setBalance] = useState(points);
  const [credits, setCredits] = useState(featuredDaysCredit);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedListing, setSelectedListing] = useState(listingIds[0]?.id ?? '');
  const referralPath = `/${locale}/signup?ref=${encodeURIComponent(username)}`;

  async function redeemBoost(listingId: string) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/growth/redeem-boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId }),
      });
      const data = (await response.json()) as { points?: number };
      if (!response.ok) throw new Error();
      setBalance(data.points ?? balance - 100);
      setNotice(t('redeemSuccess'));
    } catch {
      setNotice(t('redeemError'));
    } finally {
      setBusy(false);
    }
  }

  async function redeemFeatured(listingId: string) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/growth/redeem-featured', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId }),
      });
      if (!response.ok) throw new Error();
      setCredits((value) => value - 2);
      setNotice(t('featuredRedeemSuccess'));
    } catch {
      setNotice(t('featuredRedeemError'));
    } finally {
      setBusy(false);
    }
  }

  async function copyReferral() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${referralPath}`);
      setNotice(t('copied'));
    } catch {
      setNotice(t('copyError'));
    }
  }

  return (
    <section className="space-y-3">
      <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-brand-950 via-brand-900 to-violet-900 p-4 text-white shadow-cinematic sm:p-5">
        <div className="pointer-events-none absolute -right-10 -top-14 -z-10 size-40 rounded-full bg-violet/35 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-lime"><Sparkles className="size-3.5" />{t('eyebrow')}</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-white">{t('pointsBalance', { points: balance })}</h2>
            <p className="mt-1 max-w-sm text-[10px] leading-4 text-white/60">{t('earnRules')}</p>
          </div>
          <span className="flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-lime"><Gift className="size-6" /></span>
        </div>
        <div className="relative mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
            <p className="text-[9px] font-semibold text-white/50">{locale === 'sw' ? 'Salio la pointi' : 'Points balance'}</p>
            <p className="mt-1 text-base font-black tabular-nums">{balance.toLocaleString('en-TZ')}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
            <p className="text-[9px] font-semibold text-white/50">{locale === 'sw' ? 'Siku za Featured' : 'Featured credits'}</p>
            <p className="mt-1 text-base font-black tabular-nums">{credits}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-divider bg-white p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet/10 text-violet"><Copy className="size-4" /></span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-ink">{t('referrals')}</p>
              <p className="mt-1 text-[10px] leading-4 text-slate-500">{locale === 'sw' ? 'Shiriki kiungo chako ili kuwaalika marafiki.' : 'Share your personal invite link with friends.'}</p>
            </div>
          </div>
          <p className="mt-3 truncate rounded-lg bg-slate-50 px-3 py-2 text-[10px] text-slate-500">{referralPath}</p>
          <button className="mt-2 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[10px] font-extrabold text-brand-700 transition hover:bg-brand-100" onClick={() => void copyReferral()} type="button"><Copy className="size-3.5" />{t('copyLink')}</button>
        </div>

        <div className="rounded-2xl border border-divider bg-white p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Zap className="size-4" /></span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-ink">{t('redeemTitle')}</p>
              <p className="mt-1 text-[10px] leading-4 text-slate-500">{t('redeemDescription')}</p>
            </div>
          </div>
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[10px] font-bold text-slate-600">{t('featuredCredit', { days: credits })}</p>
          {listingIds.length ? (
            <div className="mt-2 grid grid-cols-1 gap-2">
              <select aria-label={locale === 'sw' ? 'Chagua tangazo' : 'Select listing'} className="min-h-9 w-full rounded-xl border border-divider bg-white px-3 text-[10px] font-semibold text-slate-700 outline-none focus:border-brand-500" onChange={(event) => setSelectedListing(event.target.value)} value={selectedListing}>
                {listingIds.map((listing, index) => <option key={listing.id} value={listing.id}>{listing.title || (locale === 'sw' ? `Tangazo ${index + 1}` : `Listing ${index + 1}`)}</option>)}
              </select>
              <button className="min-h-9 rounded-xl bg-brand-700 px-3 py-2 text-[10px] font-extrabold text-white transition hover:bg-brand-800 disabled:opacity-40" disabled={busy || balance < 100} onClick={() => void redeemBoost(selectedListing)} type="button">{t('redeemBoost')}</button>
              <button className="min-h-9 rounded-xl border border-brand-200 bg-white px-3 py-2 text-[10px] font-extrabold text-brand-700 transition hover:bg-brand-50 disabled:opacity-40" disabled={busy || credits < 2} onClick={() => void redeemFeatured(selectedListing)} type="button">{t('redeemFeatured')}</button>
            </div>
          ) : (
            <p className="mt-3 text-[10px] text-slate-400">{t('noListings')}</p>
          )}
        </div>
      </div>

      {notice && <p aria-live="polite" className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-[10px] font-semibold text-emerald-800" role="status">{notice}</p>}
    </section>
  );
}
