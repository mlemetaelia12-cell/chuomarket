import { ReelsFeed } from '@/components/reels/reels-feed';

export const dynamic = 'force-dynamic';

type ReelsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ reel?: string }>;
};

export default async function ReelsPage({ params, searchParams }: ReelsPageProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  // Keep database/session module initialization outside the critical rendering
  // path. A Shorts feed is public; an unavailable optional viewer session must
  // never prevent the route from rendering. Write APIs still enforce auth.
  let canUpload = false;
  let viewerName: string | null = null;
  let viewerAvatarUrl: string | null = null;
  try {
    const { requireMarketplaceUser } = await import('@/lib/marketplace-user');
    const viewer = await requireMarketplaceUser();
    canUpload = Boolean(viewer);
    viewerName = viewer?.username ?? null;
    viewerAvatarUrl = viewer?.profileImageUrl ?? null;
  } catch (error) {
    console.error('Shorts page could not resolve the optional viewer session.', error);
  }

  return (
    <main className="min-h-[calc(100svh-180px)] px-3 pb-8 pt-2 text-ink sm:px-6">
      <ReelsFeed
        canUpload={canUpload}
        initialReelId={query.reel ?? null}
        locale={locale}
        viewerAvatarUrl={viewerAvatarUrl}
        viewerName={viewerName}
      />
    </main>
  );
}
