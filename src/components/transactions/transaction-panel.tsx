'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Handshake, LoaderCircle, MapPin } from 'lucide-react';
import { useLocale } from 'next-intl';

type Transaction = {
  id: string;
  conversationId: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  status: 'agreed' | 'meeting_arranged' | 'completed' | 'cancelled';
  meetingPlace: string | null;
  meetingAt: string | null;
  buyerCompletedAt: string | null;
  sellerCompletedAt: string | null;
  completedAt: string | null;
};

export function TransactionPanel({
  conversationId,
  listingId,
  currentUserId,
}: {
  conversationId: string;
  listingId: string | null;
  currentUserId: string;
}) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [meetingPlace, setMeetingPlace] = useState('');
  const [meetingAt, setMeetingAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/messages/conversations/${conversationId}/transaction`, { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      const data = await response.json() as { transaction: Transaction | null };
      setTransaction(data.transaction);
      if (data.transaction?.meetingPlace) setMeetingPlace(data.transaction.meetingPlace);
      if (data.transaction?.meetingAt) setMeetingAt(new Date(data.transaction.meetingAt).toISOString().slice(0, 16));
      setError('');
    } catch {
      setError(sw ? 'Imeshindikana kupakia taarifa za muamala.' : 'Could not load transaction details.');
    } finally {
      setLoaded(true);
    }
  }, [conversationId, sw]);

  useEffect(() => { void load(); }, [load]);

  async function act(method: 'POST' | 'PATCH', body: Record<string, string | null>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/messages/conversations/${conversationId}/transaction`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || 'action_failed');
      await load();
    } catch (cause) {
      setError(cause instanceof Error && cause.message === 'listing_unavailable'
        ? (sw ? 'Bidhaa hii haipatikani tena.' : 'This product is no longer available.')
        : (sw ? 'Hatua haikukamilika. Jaribu tena.' : 'The action failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  if (!listingId) return null;
  const confirmedByMe = transaction && (transaction.buyerId === currentUserId
    ? Boolean(transaction.buyerCompletedAt)
    : Boolean(transaction.sellerCompletedAt));
  const confirmedByOther = transaction && (transaction.buyerId === currentUserId
    ? Boolean(transaction.sellerCompletedAt)
    : Boolean(transaction.buyerCompletedAt));

  return (
    <section className="mx-3 mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:mx-5">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Handshake className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-xs font-extrabold text-slate-900">{sw ? 'Ufuatiliaji wa muamala' : 'Transaction tracking'}</h3>
          <p className="mt-0.5 text-[9px] text-slate-500">{sw ? 'Thibitisheni wote wawili baada ya kukabidhiana bidhaa.' : 'Both people confirm after the item has been handed over.'}</p>
        </div>
        {transaction && <span className={`rounded-full px-2 py-1 text-[8px] font-extrabold ${transaction.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : transaction.status === 'cancelled' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-800'}`}>{transaction.status.replace('_', ' ').toUpperCase()}</span>}
      </div>

      {!loaded ? <p className="mt-3 text-[10px] text-slate-400">{sw ? 'Inapakia…' : 'Loading…'}</p> : !transaction ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] text-slate-500">{sw ? 'Anzisha rekodi ya makubaliano yenu hapa.' : 'Start a shared record of your agreement here.'}</p>
          <button className="rounded-full bg-emerald-700 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-50" disabled={busy} onClick={() => void act('POST', {})} type="button">
            {busy ? <LoaderCircle className="inline size-3 animate-spin" /> : null}{sw ? 'Anzisha muamala' : 'Start tracking'}
          </button>
        </div>
      ) : transaction.status === 'completed' ? (
        <p className="mt-3 flex items-center gap-2 text-[10px] font-bold text-emerald-800"><CheckCircle2 className="size-4" />{sw ? 'Muamala umethibitishwa na pande zote mbili.' : 'Both sides confirmed this transaction.'}</p>
      ) : transaction.status === 'cancelled' ? (
        <p className="mt-3 text-[10px] text-slate-500">{sw ? 'Ufuatiliaji wa muamala huu ulisimamishwa.' : 'Tracking for this transaction was cancelled.'}</p>
      ) : (
        <div className="mt-3 space-y-2">
          <label className="block text-[9px] font-bold text-slate-600" htmlFor={`meeting-place-${conversationId}`}>{sw ? 'Mahali pa kukutana' : 'Meeting place'}</label>
          <div className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0 text-slate-400" />
            <input id={`meeting-place-${conversationId}`} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] outline-none focus:border-emerald-500" maxLength={180} onChange={(event) => setMeetingPlace(event.target.value)} placeholder={sw ? 'Mf. Maktaba kuu / geti la chuo' : 'e.g. Main library / campus gate'} value={meetingPlace} />
          </div>
          <label className="block text-[9px] font-bold text-slate-600" htmlFor={`meeting-time-${conversationId}`}>{sw ? 'Tarehe na muda (si lazima)' : 'Date and time (optional)'}</label>
          <input id={`meeting-time-${conversationId}`} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] outline-none focus:border-emerald-500" onChange={(event) => setMeetingAt(event.target.value)} type="datetime-local" value={meetingAt} />
          <div className="flex flex-wrap gap-2">
            <button className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-extrabold text-emerald-800 disabled:opacity-50" disabled={busy || meetingPlace.trim().length < 3} onClick={() => void act('PATCH', { action: 'set_meeting', meetingPlace: meetingPlace.trim(), meetingAt: meetingAt ? new Date(meetingAt).toISOString() : null })} type="button">
              {busy ? <LoaderCircle className="inline size-3 animate-spin" /> : null}{sw ? 'Hifadhi makubaliano' : 'Save meeting'}
            </button>
            {transaction.status === 'meeting_arranged' && (
              <button className="rounded-full bg-emerald-700 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-50" disabled={busy || Boolean(confirmedByMe)} onClick={() => void act('PATCH', { action: 'confirm_complete' })} type="button">
                {sw ? (confirmedByMe ? 'Umeshathibitisha' : 'Thibitisha nimepokea') : (confirmedByMe ? 'You confirmed' : 'Confirm completed')}
              </button>
            )}
          </div>
          {transaction.meetingPlace && <p className="text-[9px] text-slate-500">{sw ? 'Mahali: ' : 'Place: '}{transaction.meetingPlace}{transaction.meetingAt ? ` · ${new Date(transaction.meetingAt).toLocaleString(locale)}` : ''}</p>}
          {confirmedByMe && !confirmedByOther && <p className="text-[9px] font-semibold text-amber-700">{sw ? 'Umethibitisha. Inasubiri upande mwingine.' : 'You confirmed. Waiting for the other person.'}</p>}
        </div>
      )}
      {error && <p className="mt-2 text-[9px] font-semibold text-rose-700" role="alert">{error}</p>}
    </section>
  );
}
