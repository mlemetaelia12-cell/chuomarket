'use client';

import { useState, type FormEvent } from 'react';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Flag, LoaderCircle, Send } from 'lucide-react';

type Props = {
  listingId: string;
  loggedIn: boolean;
};

/** Compact report form preserved from the previous listing page. */
export function ListingReport({ listingId, loggedIn }: Props) {
  const t = useTranslations('Browse');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('scam');
  const [details, setDetails] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeType, setNoticeType] = useState<'success' | 'error'>('error');

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setBusy(true);
    setNotice('');

    try {
      const response = await fetch(`/api/listings/${listingId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, details }),
      });

      if (response.status === 401) {
        setNotice(t('loginToReport'));
        setNoticeType('error');
        return;
      }

      if (!response.ok) {
        throw new Error('report_failed');
      }

      setNotice(t('reportSuccess'));
      setNoticeType('success');
      setDetails('');
    } catch {
      setNotice(t('actionFailed'));
      setNoticeType('error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="group overflow-hidden rounded-2xl border border-divider bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-bold text-slate-600 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <Flag className="size-4 text-slate-400" />
          {t('reportListing')}
        </span>
        <span className="text-slate-400 transition group-open:rotate-180">↓</span>
      </summary>

      <div className="border-t border-divider p-4">
        {notice && (
          <div
            aria-live="polite"
            className={`mb-3 flex items-start gap-2 rounded-xl border p-3 text-sm leading-6 ${
              noticeType === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
            role="status"
          >
            {noticeType === 'success' ? (
              <CheckCircle2 className="mt-1 size-4 shrink-0" />
            ) : (
              <Flag className="mt-1 size-4 shrink-0" />
            )}
            <span>{notice}</span>
          </div>
        )}

        {loggedIn ? (
          <form className="space-y-4" onSubmit={(event) => void report(event)}>
            <div className="space-y-2">
              <label
                className="text-xs font-bold uppercase tracking-wider text-slate-500"
                htmlFor={`report-reason-${listingId}`}
              >
                {t('reportReason')}
              </label>

              <select
                className="w-full rounded-xl border border-divider bg-slate-50 px-4 py-3 text-sm text-ink outline-none transition focus:border-brand-700 focus:ring-2 focus:ring-brand-700/10"
                id={`report-reason-${listingId}`}
                onChange={(event) => setReason(event.target.value)}
                value={reason}
              >
                <option value="scam">{t('reasons.scam')}</option>
                <option value="prohibited">{t('reasons.prohibited')}</option>
                <option value="misleading">{t('reasons.misleading')}</option>
                <option value="duplicate">{t('reasons.duplicate')}</option>
                <option value="other">{t('reasons.other')}</option>
              </select>
            </div>

            <div className="space-y-2">
              <label
                className="text-xs font-bold uppercase tracking-wider text-slate-500"
                htmlFor={`report-details-${listingId}`}
              >
                {t('reportDetails')}
              </label>

              <textarea
                className="w-full resize-y rounded-xl border border-divider bg-slate-50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-700 focus:ring-2 focus:ring-brand-700/10"
                id={`report-details-${listingId}`}
                maxLength={1000}
                onChange={(event) => setDetails(event.target.value)}
                placeholder={t('reportDetails')}
                rows={3}
                value={details}
              />
            </div>

            <button
              className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={busy}
              type="submit"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              {t('submitReport')}
            </button>
          </form>
        ) : (
          <p className="text-sm leading-6 text-slate-500">
            {t('loginToReport')}{' '}
            <Link
              className="font-bold text-brand-700 underline underline-offset-4"
              href="/login"
            >
              {t('login')}
            </Link>
          </p>
        )}
      </div>
    </details>
  );
}