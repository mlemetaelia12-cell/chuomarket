'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { BadgeCheck, GraduationCap, ShieldCheck } from 'lucide-react';

type RequestRow = { id: string; userId: string; username: string; university: string | null; note: string | null; status: string; createdAt: string };

export function SellerVerificationQueue() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/verifications', { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      const data = await response.json() as { requests: RequestRow[] };
      setRows(data.requests);
    } catch { setError(sw ? 'Imeshindikana kupakia maombi ya uthibitisho.' : 'Could not load verification requests.'); }
    finally { setLoading(false); }
  }, [sw]);

  useEffect(() => { void load(); }, [load]);

  async function review(id: string, status: 'verified' | 'rejected') {
    setBusy(id); setError('');
    try {
      const response = await fetch('/api/admin/verifications', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status, reviewerNote: reviewNotes[id] ?? '' }) });
      if (!response.ok) throw new Error('review_failed');
      await load();
    } catch { setError(sw ? 'Hatua haikukamilika.' : 'Could not update this request.'); }
    finally { setBusy(''); }
  }

  return (
    <section className="space-y-3 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-blue-700">TRUST & SAFETY</p><h2 className="mt-1 text-base font-black text-slate-900">{sw ? 'Maombi ya Verified Seller' : 'Seller verification requests'}</h2></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">{rows.length}</span></div>
      {error && <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-700" role="alert">{error}</p>}
      {loading ? <p className="py-4 text-xs text-slate-500">{sw ? 'Inapakia…' : 'Loading…'}</p> : rows.length ? <div className="grid gap-2 sm:grid-cols-2">{rows.map((row) => <article className="rounded-xl border border-slate-200 p-3" key={row.id}><div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BadgeCheck className="size-5" /></span><div className="min-w-0"><p className="truncate text-xs font-extrabold text-slate-900">@{row.username}</p><p className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-500"><GraduationCap className="size-3" />{row.university || (sw ? 'Chuo hakijatajwa' : 'University not set')}</p></div></div>{row.note && <p className="mt-3 text-xs leading-5 text-slate-600">{row.note}</p>}<textarea aria-label={sw ? 'Ujumbe wa admin kwa muuzaji' : 'Admin response to seller'} className="mt-3 min-h-16 w-full rounded-lg border border-slate-200 p-2 text-xs outline-none focus:border-blue-400" maxLength={500} onChange={(event) => setReviewNotes((current) => ({ ...current, [row.id]: event.target.value }))} placeholder={sw ? 'Ujumbe wa hiari kwa muuzaji…' : 'Optional note to the seller…'} value={reviewNotes[row.id] ?? ''} /><div className="mt-3 flex gap-2"><button className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void review(row.id, 'verified')} type="button">{sw ? 'Thibitisha' : 'Verify seller'}</button><button className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-600 disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void review(row.id, 'rejected')} type="button">{sw ? 'Kataa' : 'Reject'}</button></div>{busy === row.id && <p className="mt-2 text-[9px] text-slate-400">{sw ? 'Inahifadhi…' : 'Saving…'}</p>}</article>)}</div> : <div className="rounded-xl bg-slate-50 p-5 text-center"><ShieldCheck className="mx-auto size-6 text-emerald-600" /><p className="mt-2 text-xs text-slate-500">{sw ? 'Hakuna maombi yanayosubiri.' : 'No pending verification requests.'}</p></div>}
    </section>
  );
}
