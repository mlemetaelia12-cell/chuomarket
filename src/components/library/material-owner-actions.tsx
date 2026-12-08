'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { Trash2 } from 'lucide-react';

export function MaterialOwnerActions({ materialId, swahili }: { materialId: string; swahili: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    const confirmed = window.confirm(
      swahili ? 'Una uhakika unataka kufuta PDF hii kabisa?' : 'Permanently delete this PDF?',
    );
    if (!confirmed || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/library/${materialId}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setError(swahili ? 'Imeshindikana kufuta PDF. Jaribu tena.' : 'Could not delete the PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-extrabold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
        disabled={busy}
        onClick={() => void remove()}
        type="button"
      >
        <Trash2 className="size-3.5" />
        {busy ? (swahili ? 'Inafuta…' : 'Deleting…') : (swahili ? 'Futa PDF yangu' : 'Delete my PDF')}
      </button>
      {error && <p className="text-[10px] text-rose-700" role="alert">{error}</p>}
    </div>
  );
}
