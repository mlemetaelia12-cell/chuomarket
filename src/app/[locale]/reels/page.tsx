import { getLocale } from 'next-intl/server';

import { ReelsFeed } from '@/components/reels/reels-feed';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';

type ReelsPageProps = {
  searchParams: Promise<{ reel?: string }>;
};

export default async function ReelsPage({ searchParams }: ReelsPageProps) {
  const [user, locale, params] = await Promise.all([
    requireMarketplaceUser(),
    getLocale(),
    searchParams,
  ]);

  return (
    <main className="min-h-[calc(100svh-180px)] px-3 pb-8 pt-2 text-ink sm:px-6">
      <ReelsFeed
        canUpload={Boolean(user)}
        initialReelId={params.reel ?? null}
        locale={locale}
      />
    </main>
  );
}
