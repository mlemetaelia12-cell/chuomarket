'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { Check, LoaderCircle, UserPlus } from 'lucide-react';

type Props = {
  username: string;
  initialFollowing: boolean;
  initialFollowerCount: number;
  canFollow: boolean;
  locale: string;
};

export function SellerFollowButton({
  username,
  initialFollowing,
  initialFollowerCount,
  canFollow,
  locale,
}: Props) {
  const router = useRouter();
  const sw = locale === 'sw';
  const [following, setFollowing] = useState(initialFollowing);
  const [followerCount, setFollowerCount] = useState(initialFollowerCount);
  const [busy, setBusy] = useState(false);

  async function toggleFollow() {
    if (!canFollow) {
      router.push('/login');
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/sellers/${encodeURIComponent(username)}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 428) router.push('/login');
        return;
      }
      setFollowing(Boolean(data.isFollowing));
      setFollowerCount(Number(data.followerCount ?? 0));
    } catch {
      // Keep the current state so the user can retry after a network interruption.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[11px] font-extrabold shadow-sm transition hover:-translate-y-0.5 disabled:opacity-60 ${following ? 'border border-lime/30 bg-lime/10 text-lime' : 'bg-lime text-slate-950 hover:bg-lime/90'}`}
        disabled={busy}
        onClick={() => void toggleFollow()}
        type="button"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : following ? <Check className="size-4" /> : <UserPlus className="size-4" />}
        {following ? (sw ? 'Unafuata' : 'Following') : (sw ? 'Fuata' : 'Follow')}
      </button>
      <span className="text-[10px] font-semibold text-white/75">
        {followerCount.toLocaleString()} {sw ? 'followers' : 'followers'}
      </span>
    </div>
  );
}
