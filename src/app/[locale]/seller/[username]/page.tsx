import { and, desc, eq, sql } from 'drizzle-orm';
import type { Metadata } from 'next';
import Image from 'next/image';
import { alias } from 'drizzle-orm/pg-core';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { db } from '@/db';
import { authUsers, favorites, listings, messageConversations, sellerReviews, sellerVerifications, userFollows, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { ListingCard } from '@/components/browse/listing-card';
import { SellerReviewForm } from '@/components/sellers/seller-review-form';
import { SellerFollowButton } from '@/components/sellers/seller-follow-button';
import { Link } from '@/i18n/navigation';

type Props = { params: Promise<{ username: string; locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username, locale } = await params;
  const seller = await db.query.users.findFirst({
    where: eq(users.username, username.toLowerCase()),
    columns: { id: true, username: true, profileImageUrl: true, banned: true },
    with: { university: { columns: { name: true, acronym: true } } },
  });
  if (!seller || seller.banned) return { title: 'Seller not found | ChuoBasket' };
  const title = '@' + seller.username + ' | ChuoBasket Seller';
  const description = 'Discover products and seller information for @' + seller.username
    + (seller.university?.name ? ' at ' + seller.university.name : '')
    + ' on ChuoBasket, Tanzania’s student marketplace.';
  const url = 'https://chuobasket.vercel.app/' + (locale || 'en') + '/seller/' + encodeURIComponent(seller.username);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'profile', siteName: 'ChuoBasket', title, description, url, ...(seller.profileImageUrl ? { images: [seller.profileImageUrl] } : {}) },
    twitter: { card: 'summary', title, description, ...(seller.profileImageUrl ? { images: [seller.profileImageUrl] } : {}) },
  };
}

export default async function SellerProfilePage({ params }: Props) {
  const { username } = await params;
  const [viewer, locale, t] = await Promise.all([
    requireMarketplaceUser(),
    getLocale(),
    getTranslations('Browse'),
  ]);

  const seller = await db.query.users.findFirst({
    where: eq(users.username, username.toLowerCase()),
    with: { university: true },
  });
  if (!seller || seller.banned) notFound();

  const reviewer = alias(users, 'seller_review_author');
  const [
    rows,
    favoriteRows,
    authProfile,
    verification,
    ratingStatsRows,
    salesRows,
    soldItems,
    reviewRows,
    reviewableRows,
    reviewedRows,
  ] = await Promise.all([
    db.query.listings.findMany({
      where: and(eq(listings.ownerId, seller.id), eq(listings.status, 'published')),
      orderBy: [desc(listings.createdAt)],
      with: { images: true },
    }),
    viewer
      ? db.select({ listingId: favorites.listingId }).from(favorites).where(eq(favorites.userId, viewer.id))
      : Promise.resolve([]),
    db.select({ createdAt: authUsers.createdAt }).from(authUsers).where(eq(authUsers.id, seller.authUserId ?? '')).limit(1),
    db.query.sellerVerifications.findFirst({ where: and(eq(sellerVerifications.userId, seller.id), eq(sellerVerifications.status, 'verified')) }),
    db.select({
      average: sql<number>`coalesce(round(avg(${sellerReviews.rating})::numeric, 1), 0)::float`,
      count: sql<number>`count(*)::int`,
    }).from(sellerReviews).where(eq(sellerReviews.sellerId, seller.id)),
    db.select({ count: sql<number>`count(*)::int` }).from(listings).where(and(eq(listings.ownerId, seller.id), eq(listings.status, 'sold'))),
    db.query.listings.findMany({ where: and(eq(listings.ownerId, seller.id), eq(listings.status, 'sold')), orderBy: [desc(listings.updatedAt)], limit: 8 }),
    db.select({
      id: sellerReviews.id,
      listingId: sellerReviews.listingId,
      reviewerId: sellerReviews.reviewerId,
      rating: sellerReviews.rating,
      comment: sellerReviews.comment,
      createdAt: sellerReviews.createdAt,
      reviewerUsername: reviewer.username,
    }).from(sellerReviews)
      .innerJoin(reviewer, eq(sellerReviews.reviewerId, reviewer.id))
      .where(eq(sellerReviews.sellerId, seller.id))
      .orderBy(desc(sellerReviews.createdAt))
      .limit(8),
    viewer
      ? db.select({ listingId: listings.id, title: listings.title })
          .from(messageConversations)
          .innerJoin(listings, eq(messageConversations.listingId, listings.id))
          .where(and(
            eq(messageConversations.buyerId, viewer.id),
            eq(messageConversations.sellerId, seller.id),
            eq(listings.status, 'sold'),
          ))
      : Promise.resolve([]),
    viewer
      ? db.select({ listingId: sellerReviews.listingId }).from(sellerReviews)
          .where(and(eq(sellerReviews.sellerId, seller.id), eq(sellerReviews.reviewerId, viewer.id)))
      : Promise.resolve([]),
  ]);

  const [followerCountRows, viewerFollowRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` })
      .from(userFollows)
      .where(eq(userFollows.followingId, seller.id)),
    viewer && viewer.id !== seller.id
      ? db.select({ id: userFollows.id })
          .from(userFollows)
          .where(and(
            eq(userFollows.followerId, viewer.id),
            eq(userFollows.followingId, seller.id),
          ))
          .limit(1)
      : Promise.resolve([]),
  ]);
  const followerCount = Number(followerCountRows[0]?.count ?? 0);
  const isFollowingSeller = viewerFollowRows.length > 0;

  const favoriteIds = favoriteRows.map((row) => row.listingId);
  const reviewedIds = new Set(reviewedRows.map((row) => row.listingId));
  const canReview = reviewableRows.filter((row) => !reviewedIds.has(row.listingId));
  const average = Number(ratingStatsRows[0]?.average ?? 0);
  const reviewCount = Number(ratingStatsRows[0]?.count ?? 0);
  const soldCount = Number(salesRows[0]?.count ?? 0);
  const joined = (authProfile[0]?.createdAt ?? seller.createdAt).toLocaleDateString(locale, { year: 'numeric', month: 'long' });
  const initial = seller.username.charAt(0).toUpperCase();

  return (
    <main className="min-h-screen bg-canvas px-4 pb-28 pt-6 text-ink sm:px-6 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        dateCreated: seller.createdAt.toISOString(),
        mainEntity: {
          '@type': 'Person',
          name: seller.username,
          identifier: seller.username,
          image: seller.profileImageUrl || undefined,
          affiliation: seller.university ? { '@type': 'CollegeOrUniversity', name: seller.university.name } : undefined,
        },
      }).replace(/</g, '\\u003c') }} />
      <div className="mx-auto max-w-6xl space-y-6 sm:space-y-7">
        <Link className="inline-flex items-center gap-2 rounded-full border border-divider bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-violet hover:text-violet" href="/">
          <span aria-hidden="true">←</span>{t('backToBrowse')}
        </Link>

        <header className="relative isolate overflow-hidden rounded-[30px] bg-cinematic-gradient p-5 text-white shadow-cinematic sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 -z-10 size-80 rounded-full bg-violet/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 -z-10 size-72 rounded-full bg-lime/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[22px] border border-white/20 bg-gradient-to-br from-violet to-brand-950 text-2xl font-black text-white shadow-violet-glow sm:size-20 sm:text-3xl">
                {seller.profileImageUrl
                  ? <Image alt={`@${seller.username}`} className="size-full object-cover" height={80} src={seller.profileImageUrl} unoptimized width={80} />
                  : initial}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-lime">{t('sellerProfile')}</p>
                <h1 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-black tracking-tight sm:text-3xl">@{seller.username}{verification && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2 py-1 text-[9px] font-extrabold text-emerald-200"><span aria-hidden="true">✓</span> VERIFIED</span>}</h1>
                <p className="mt-1.5 text-xs text-white/65">{t('memberSince', { date: joined })}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-cyan-100"><span aria-hidden="true">🎓</span>{seller.university?.name ?? (locale === 'sw' ? 'Chuo hakijatajwa' : 'University not listed')}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:min-w-[310px] sm:gap-3">
              <div className="rounded-xl border border-white/10 bg-white/10 p-3 backdrop-blur-md"><p className="text-xl font-black text-lime sm:text-2xl">{rows.length}</p><p className="mt-1 text-[9px] font-semibold text-white/65">{locale === 'sw' ? 'Zinazopatikana' : 'Available'}</p></div>
              <div className="rounded-xl border border-white/10 bg-white/10 p-3 backdrop-blur-md"><p className="text-xl font-black text-lime sm:text-2xl">{soldCount}</p><p className="mt-1 text-[9px] font-semibold text-white/65">{locale === 'sw' ? 'Zilizouzwa' : 'Sold'}</p></div>
              <div className="rounded-xl border border-white/10 bg-white/10 p-3 backdrop-blur-md"><p className="text-xl font-black text-lime sm:text-2xl">{average.toFixed(1)}<span className="ml-0.5 text-[10px] text-amber-300">★</span></p><p className="mt-1 text-[9px] font-semibold text-white/65">{reviewCount} {locale === 'sw' ? 'tathmini' : 'reviews'}</p></div>
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <p className="text-[10px] leading-5 text-white/55">{locale === 'sw' ? 'Wasifu wa muuzaji katika soko la wanachuo.' : 'Seller profile in the student marketplace.'}</p>
            <div className="flex flex-wrap items-center gap-2">
              {viewer?.id !== seller.id && (
                <SellerFollowButton
                  username={seller.username}
                  initialFollowing={isFollowingSeller}
                  initialFollowerCount={followerCount}
                  canFollow={Boolean(viewer)}
                  locale={locale}
                />
              )}
              <Link className="rounded-full border border-lime/20 bg-lime/10 px-3 py-2 text-[10px] font-bold text-lime" href="/trust">{locale === 'sw' ? 'Kuhusu Verified Sellers' : 'About verified sellers'}</Link>
            </div>
          </div>
        </header>

        {canReview.length > 0 && (
          <section className="space-y-3 rounded-[22px] border border-blue-100 bg-white p-4 shadow-sm">
            <div><h2 className="text-sm font-black text-slate-900">{locale === 'sw' ? 'Tathmini ya muuzaji' : 'Rate this seller'}</h2><p className="mt-1 text-[10px] text-slate-500">{locale === 'sw' ? 'Unaweza kutathmini baada ya bidhaa uliyozungumzia kuwekewa alama ya kuuzwa.' : 'You can review after an item you discussed has been marked sold.'}</p></div>
            <div className="grid gap-2 sm:grid-cols-2">{canReview.map((item) => <SellerReviewForm key={item.listingId} username={seller.username} listingId={item.listingId} listingTitle={item.title} />)}</div>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[0.2em] text-violet">{locale === 'sw' ? 'SOKO LA CHUO' : 'CAMPUS MARKETPLACE'}</p><h2 className="mt-1 text-xl font-black tracking-tight text-ink sm:text-2xl">{t('sellerListings')}</h2><p className="mt-1 text-xs text-slate-500">{t('sellerListingCount', { count: rows.length })}</p></div></div>
          {rows.length > 0 ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{rows.map((item) => <ListingCard favoriteIds={favoriteIds} key={item.id} listing={item} loggedIn={Boolean(viewer)} />)}</div> : <div className="rounded-[28px] border border-divider bg-white px-6 py-12 text-center shadow-card"><div className="mx-auto flex size-14 items-center justify-center rounded-3xl bg-violet/10 text-3xl">✦</div><h3 className="mt-4 text-base font-extrabold text-ink">{t('noSellerListings')}</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">{locale === 'sw' ? 'Matangazo mapya ya muuzaji huyu yakichapishwa yataonekana hapa.' : 'New published listings from this seller will appear here.'}</p></div>}
        </section>

        {soldItems.length > 0 && (
          <section className="space-y-3 rounded-[22px] border border-divider bg-white p-4 shadow-sm sm:p-5">
            <div><h2 className="text-sm font-black text-slate-900">{locale === 'sw' ? 'Historia ya mauzo' : 'Sales history'}</h2><p className="mt-1 text-[10px] text-slate-500">{locale === 'sw' ? 'Bidhaa zilizowekwa alama ya kuuzwa na muuzaji huyu.' : 'Items this seller has marked as sold.'}</p></div>
            <div className="divide-y divide-slate-100">{soldItems.map((item) => <div className="flex items-center justify-between gap-3 py-2.5" key={item.id}><div className="min-w-0"><p className="truncate text-xs font-bold text-slate-800">{item.title}</p><p className="mt-1 text-[9px] text-slate-400">{locale === 'sw' ? 'Imeuzwa' : 'Marked sold'} · {item.updatedAt.toLocaleDateString(locale)}</p></div><span className="shrink-0 text-xs font-black text-slate-600">TSh {item.priceTsh.toLocaleString('en-TZ')}</span></div>)}</div>
          </section>
        )}

        <section className="space-y-3 rounded-[22px] border border-divider bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between"><div><h2 className="text-sm font-black text-slate-900">{locale === 'sw' ? 'Tathmini za wanunuzi' : 'Buyer reviews'}</h2><p className="mt-1 text-[10px] text-slate-500">{reviewCount} {locale === 'sw' ? 'jumla ya tathmini' : 'total reviews'}</p></div><span className="text-lg font-black text-amber-500">{average.toFixed(1)} ★</span></div>
          {reviewRows.length ? <div className="space-y-2">{reviewRows.map((review) => <article className="rounded-xl bg-slate-50 p-3" key={review.id}><div className="flex items-center justify-between gap-2"><p className="text-xs font-extrabold text-slate-900">@{review.reviewerUsername}</p><span className="text-xs font-black text-amber-500">{'★'.repeat(review.rating)}<span className="text-slate-300">{'★'.repeat(5-review.rating)}</span></span></div>{review.comment && <p className="mt-2 text-xs leading-5 text-slate-600">{review.comment}</p>}<p className="mt-2 text-[9px] text-slate-400">{new Date(review.createdAt).toLocaleDateString(locale)}</p></article>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">{locale === 'sw' ? 'Bado hakuna tathmini. Tathmini zinaweza kutumwa baada ya mauzo yaliyothibitishwa kupitia mazungumzo.' : 'No reviews yet. Reviews can be submitted after a sale discussed through ChuoBasket messages.'}</p>}
        </section>
      </div>
    </main>
  );
}
