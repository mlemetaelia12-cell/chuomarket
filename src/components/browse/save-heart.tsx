'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';

type Props = {
  listingId: string;
  loggedIn: boolean;
  initialFavorite: boolean;
};

/** Circular heart with an instant optimistic toggle. */
export function SaveHeart({ listingId, loggedIn, initialFavorite }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    if (!loggedIn) {
      router.push('/login');
      return;
    }

    const next = !saved;
    setSaved(next);
    setBusy(true);

    try {
      const response = await fetch(`/api/listings/${listingId}/favorite`, { method: 'POST' });
      if (!response.ok) throw new Error('failed');
      const result = (await response.json()) as { favorited?: boolean };
      if (typeof result.favorited === 'boolean') setSaved(result.favorited);
    } catch {
      setSaved(!next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      aria-label={saved ? 'Remove from saved' : 'Save this listing'}
      aria-pressed={saved}
      className="grid size-8 place-items-center rounded-full border border-white/70 bg-white/90 text-slate-600 shadow-sm backdrop-blur transition hover:scale-105 hover:text-rose-500 active:scale-95"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void toggle();
      }}
      type="button"
    >
      <svg
        aria-hidden="true"
        className={`size-4 transition ${saved ? 'fill-rose-500 text-rose-500' : 'fill-none'}`}
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path d="M12 20.25 4.5 13a4.95 4.95 0 0 1 7-7l.5.5.5-.5a4.95 4.95 0 0 1 7 7Z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
