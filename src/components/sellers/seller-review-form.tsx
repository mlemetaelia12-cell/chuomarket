'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useLocale } from 'next-intl';
import { LoaderCircle, Star } from 'lucide-react';

export function SellerReviewForm({ username, listingId, listingTitle }: { username: string; listingId: string; listingTitle: string }) {
  const router = useRouter();
  const locale = useLocale();
  const sw = locale === 'sw';
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/sellers/${encodeURIComponent(username)}/reviews`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ listingId, rating, comment }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(result.error === 'already_reviewed'
          ? (sw ? 'Ulishatuma tathmini kwa bidhaa hii.' : 'You have already reviewed this item.')
          : (sw ? 'Imeshindikana kutuma tathmini.' : 'Could not submit your review.'));
        return;
      }
      router.refresh();
    } catch { setError(sw ? 'Imeshindikana kutuma tathmini.' : 'Could not submit your review.'); }
    finally { setBusy(false); }
  }

  return <article className="rounded-xl border border-blue-100 bg-blue-50/50 p-3"><p className="text-[10px] font-extrabold text-slate-900">{sw ? 'Tathmini ya manunuzi yako' : 'Review your purchase'}</p><p className="mt-1 truncate text-[9px] text-slate-500">{listingTitle}</p><div className="mt-2 flex items-center gap-1" aria-label={sw ? 'Chagua nyota' : 'Choose rating'}>{[1,2,3,4,5].map((value) => <button aria-label={`${value} stars`} className={value <= rating ? 'text-amber-500' : 'text-slate-300'} key={value} onClick={() => setRating(value)} type="button"><Star className="size-5" fill="currentColor" /></button>)}</div><textarea className="mt-2 min-h-16 w-full rounded-lg border border-slate-200 bg-white p-2 text-[10px] outline-none focus:border-blue-400" maxLength={500} onChange={(event) => setComment(event.target.value)} placeholder={sw ? 'Maoni (si lazima)…' : 'Comment (optional)…'} value={comment} />{error && <p className="mt-1 text-[9px] text-rose-700">{error}</p>}<button className="mt-2 inline-flex min-h-8 w-full items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-50" disabled={busy} onClick={() => void submit()} type="button">{busy ? <LoaderCircle className="size-3 animate-spin" /> : <Star className="size-3" />}{sw ? 'Tuma tathmini' : 'Submit review'}</button></article>;
}
