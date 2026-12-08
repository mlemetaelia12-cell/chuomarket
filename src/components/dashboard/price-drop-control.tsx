'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useLocale } from 'next-intl';
import { ArrowDown, LoaderCircle, X } from 'lucide-react';

export function PriceDropControl({ listingId, currentPrice }: { listingId: string; currentPrice: number }) {
  const router = useRouter();
  const locale = useLocale();
  const sw = locale === 'sw';
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(String(currentPrice));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    const nextPrice = Number(price);
    if (!Number.isSafeInteger(nextPrice) || nextPrice <= 0 || nextPrice >= currentPrice) {
      setError(sw ? 'Weka bei iliyo chini ya bei ya sasa.' : 'Enter a price lower than the current price.');
      return;
    }
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/listings/${listingId}/price`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ priceTsh: nextPrice }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; notified?: number };
      if (!response.ok) throw new Error(result.error || 'update_failed');
      setOpen(false);
      router.refresh();
    } catch (saveError) {
      const code = saveError instanceof Error ? saveError.message : 'update_failed';
      setError(code === 'price_must_decrease'
        ? (sw ? 'Bei mpya lazima iwe chini ya ya sasa.' : 'The new price must be lower.')
        : (sw ? 'Imeshindikana kubadili bei.' : 'Could not update the price.'));
    } finally { setBusy(false); }
  }

  return (
    <div className="mt-2">
      {!open ? <button className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-[9px] font-extrabold text-blue-700 transition hover:bg-blue-100" onClick={() => { setPrice(String(currentPrice)); setOpen(true); }} type="button"><ArrowDown className="size-3.5" />{sw ? 'Punguza bei' : 'Drop price'}</button> : <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-2"><div className="flex items-center gap-1.5"><span className="text-[9px] font-bold text-slate-500">TSh</span><input aria-label={sw ? 'Bei mpya' : 'New price'} className="h-8 min-w-0 flex-1 rounded-lg border border-blue-100 bg-white px-2 text-xs font-bold outline-none focus:border-blue-400" inputMode="numeric" onChange={(event) => setPrice(event.target.value.replace(/[^0-9]/g, ''))} value={price} /><button aria-label="Close" className="flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white" onClick={() => setOpen(false)} type="button"><X className="size-3.5" /></button></div>{error && <p className="mt-1 text-[9px] text-rose-700">{error}</p>}<button className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 px-2 py-2 text-[9px] font-extrabold text-white disabled:opacity-50" disabled={busy} onClick={() => void save()} type="button">{busy ? <LoaderCircle className="size-3 animate-spin" /> : <ArrowDown className="size-3" />}{sw ? 'Hifadhi bei mpya' : 'Save new price'}</button></div>}
    </div>
  );
}
