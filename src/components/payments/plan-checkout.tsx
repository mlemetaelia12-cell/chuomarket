'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, CreditCard, LoaderCircle } from 'lucide-react';

type Props = {
  planCode: string;
  listingId?: string;
  priceTsh: number;
  planName: string;
};

export function PlanCheckout({ planCode, listingId, priceTsh, planName }: Props) {
  const t = useTranslations('Payments');
  const locale = useLocale();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function checkout() {
    if (busy) return;

    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          planCode,
          listingId,
          locale,
        }),
      });

      const result = (await response.json().catch(() => ({}))) as {
        redirectUrl?: string;
        error?: string;
      };

      if (!response.ok || !result.redirectUrl) {
        setError(
          result.error === 'whatsapp_required'
            ? t('whatsappRequired')
            : result.error === 'payment_status_pending'
              ? t('paymentPending')
              : t('checkoutError'),
        );
        return;
      }

      // Continue to the payment provider.
      window.location.assign(result.redirectUrl);
    } catch (checkoutError) {
      console.error('PLAN CHECKOUT ERROR:', checkoutError);
      setError(t('checkoutError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        aria-busy={busy}
        className="group flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand-700 to-brand-800 px-5 py-3.5 text-sm font-extrabold text-white shadow-lime-glow transition duration-200 hover:-translate-y-0.5 hover:from-brand-800 hover:to-brand-900 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        disabled={busy}
        onClick={() => void checkout()}
        type="button"
      >
        {busy ? (
          <>
            <LoaderCircle className="size-5 animate-spin" />
            {t('starting')}
          </>
        ) : (
          <>
            <CreditCard className="size-5" />
            <span>
              {t('payNow', {
                price: priceTsh.toLocaleString('en-TZ'),
                plan: planName,
              })}
            </span>
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </>
        )}
      </button>

      {error && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold leading-6 text-rose-700"
          role="alert"
        >
          {error}
        </div>
      )}
    </div>
  );
}
