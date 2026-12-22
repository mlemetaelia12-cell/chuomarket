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
      <div className="relative isolate overflow-hidden rounded-xl bg-gradient-to-br from-navy-900 via-navy-950 to-navy-800 p-4 text-white shadow-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-14 -z-10 size-40 rounded-full bg-brand-700/25 blur-3xl"
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-brand-300">
              <Sparkles className="size-3.5" />
              {t('eyebrow')}
            </p>
            <p className="mt-1.5 max-w-sm text-[10px] leading-4 text-white/60">{t('earnRules')}</p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-brand-300">
            <Gift className="size-5" />
          </span>
        </div>
        <div className="relative mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
            <p className="text-[9px] font-semibold text-white/55">
              {locale === 'sw' ? 'Salio la pointi' : 'Points balance'}
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-white">
              ({balance.toLocaleString('en-TZ')})
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
            <p className="text-[9px] font-semibold text-white/55">
              {locale === 'sw' ? 'Mikopo ya Featured' : 'Featured credits'}
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-white">({credits})</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-divider bg-canvas-subtle p-3 sm:p-4">
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700">
            <Copy className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink">{t('referrals')}</p>
            <p className="mt-0.5 text-[10px] leading-4 text-ink-muted">
              {locale === 'sw'
                ? 'Shiriki kiungo chako ili kuwaalika marafiki.'
                : 'Share your personal invite link with friends.'}
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex items-stretch gap-2">
          <label className="sr-only" htmlFor="referral-link">
            {locale === 'sw' ? 'Kiungo cha rufaa' : 'Referral link'}
          </label>
          <input
            className="min-h-9 min-w-0 flex-1 rounded-lg border border-divider bg-white px-3 text-[11px] font-medium text-ink-secondary outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/10"
            defaultValue={referralPath}
            id="referral-link"
            readOnly
            size={1}
            type="text"
          />
          <button
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-3 text-[11px] font-extrabold text-white transition hover:bg-brand-800"
            onClick={() => void copyReferral()}
            type="button"
          >
            <Copy className="size-3.5" />
            {t('copyLink')}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-divider bg-canvas-subtle p-3 sm:p-4">
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-orange-dark">
            <Zap className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink">{t('redeemTitle')}</p>
            <p className="mt-0.5 text-[10px] leading-4 text-ink-muted">{t('redeemDescription')}</p>
          </div>
        </div>
        <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-[10px] font-bold text-ink-secondary">
          {t('featuredCredit', { days: credits })}
        </p>
        {listingIds.length ? (
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
            <select
              aria-label={locale === 'sw' ? 'Chagua tangazo' : 'Select listing'}
              className="min-h-9 w-full rounded-lg border border-divider bg-white px-3 text-[11px] font-semibold text-ink-secondary outline-none focus:border-brand-600"
              onChange={(event) => setSelectedListing(event.target.value)}
              value={selectedListing}
            >
              {listingIds.map((listing, index) => (
                <option key={listing.id} value={listing.id}>
                  {listing.title ||
                    (locale === 'sw' ? `Tangazo ${index + 1}` : `Listing ${index + 1}`)}
                </option>
              ))}
            </select>
            <button
              className="min-h-9 whitespace-nowrap rounded-lg bg-brand-700 px-3 py-2 text-[11px] font-extrabold text-white transition hover:bg-brand-800 disabled:opacity-40"
              disabled={busy || balance < 100}
              onClick={() => void redeemBoost(selectedListing)}
              type="button"
            >
              {t('redeemBoost')}
            </button>
            <button
              className="min-h-9 whitespace-nowrap rounded-lg border border-brand-200 bg-white px-3 py-2 text-[11px] font-extrabold text-brand-700 transition hover:bg-brand-50 disabled:opacity-40"
              disabled={busy || credits < 2}
              onClick={() => void redeemFeatured(selectedListing)}
              type="button"
            >
              {t('redeemFeatured')}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-[10px] text-ink-subtle">{t('noListings')}</p>
        )}
      </div>

      {notice && (
        <p
          aria-live="polite"
          className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-[10px] font-semibold text-brand-800"
          role="status"
        >
          {notice}
        </p>
      )}
    </section>
  );
}
