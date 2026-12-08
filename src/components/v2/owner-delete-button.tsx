'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { CheckCircle2, Trash2 } from 'lucide-react';

export function OwnerDeleteButton({ endpoint, swahili, kind }: { endpoint: string; swahili: boolean; kind: 'service' | 'room' | 'roommate' }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = swahili ? 'Futa tangazo langu' : 'Delete my post';
  const confirmText = swahili
    ? 'Una uhakika unataka kufuta tangazo hili kabisa?'
    : 'Permanently delete this post?';
  const closeLabel = kind === 'room'
    ? (swahili ? 'Chumba kimepatikana' : 'Mark as filled')
    : (swahili ? 'Nimepata roommate' : 'Close roommate request');

  async function closePost() {
    if (busy) return;
    const confirmed = window.confirm(swahili ? 'Thibitisha kuwa chumba/roommate amepatikana. Tangazo litaondolewa kwenye matangazo yanayoendelea.' : 'Confirm this room or roommate request is complete. It will be removed from active results.');
    if (!confirmed) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: kind === 'room' ? 'filled' : 'closed' }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setError(swahili ? 'Imeshindikana kufunga tangazo.' : 'Could not close this post.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy || !window.confirm(confirmText)) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(endpoint, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setError(swahili ? 'Imeshindikana kufuta. Jaribu tena.' : 'Could not delete this post. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      {kind !== 'service' && (
        <button className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-extrabold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50" disabled={busy} onClick={() => void closePost()} type="button">
          <CheckCircle2 className="size-3.5" />{closeLabel}
        </button>
      )}
      <button className="ml-1 inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-extrabold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50" disabled={busy} onClick={() => void remove()} type="button">
        <Trash2 className="size-3.5" />{busy ? (swahili ? 'Inatekeleza…' : 'Working…') : label}
      </button>
      {error && <p className="text-[10px] text-rose-700" role="alert">{error}</p>}
    </div>
  );
}
