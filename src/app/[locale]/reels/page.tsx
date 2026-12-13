import { getLocale } from 'next-intl/server';

import { ReelsFeed } from '@/components/reels/reels-feed';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';

export default async function ReelsPage() {
  const [user, locale] = await Promise.all([
    requireMarketplaceUser(),
    getLocale(),
  ]);

  return (
    <main className="min-h-[calc(100svh-180px)] px-3 pb-8 pt-2 text-ink sm:px-6">
      <ReelsFeed canUpload={Boolean(user)} locale={locale} />
    </main>
  );
}
