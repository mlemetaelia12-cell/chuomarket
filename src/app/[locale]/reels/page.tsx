import { ReelsFeed } from '@/components/reels/reels-feed';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';

type ReelsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ reel?: string }>;
};

export default async function ReelsPage({ params, searchParams }: ReelsPageProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  // Authentication is optional for viewing Shorts. A transient session lookup
  // must not take down the entire page; engagement/upload APIs still enforce auth.
  let user = null;
  try {
    user = await requireMarketplaceUser();
  } catch (error) {
    console.error('Shorts page could not resolve the viewer session.', error);
  }

  return (
    <main className="min-h-[calc(100svh-180px)] px-3 pb-8 pt-2 text-ink sm:px-6">
      <ReelsFeed
        canUpload={Boolean(user)}
        initialReelId={query.reel ?? null}
        locale={locale}
      />
    </main>
  );
}
