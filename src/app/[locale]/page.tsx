import { and, count, desc, eq, gte, ilike, lte, notInArray, or, sql } from 'drizzle-orm';
import { ArrowRight, Plus, Shapes } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { db } from '@/db';
import { favorites, launchOfferCampaigns, launchOfferEnrollments, listings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { FoundingOfferPill } from '@/components/browse/founding-offer-pill';
import { ListingCard } from '@/components/browse/listing-card';
import { MarketplaceToolbar } from '@/components/browse/marketplace-toolbar';
import { Link } from '@/i18n/navigation';
import { universities } from '@/data/universities';

type SearchParams = Promise<{
  q?: string;
  category?: string;
  min?: string;
  max?: string;
  sort?: string;
  page?: string;
  university?: string;
}>;

const validCategories = ['books', 'electronics', 'clothes', 'utensils', 'other'] as const;

const LAUNCH_OFFER_CODE = 'founding-100';

// Obvious placeholder titles left behind by drafts, seeds and test posts.
const placeholderTitles = [
  'title',
  'your product',
  'product',
  'test',
  'item',
  'untitled',
  'draft',
  'sample',
];

type LaunchOfferStats = {
  maxUsers: number;
  enrolled: number;
  remaining: number;
  active: boolean;
} | null;

async function getLaunchOfferStats(): Promise<LaunchOfferStats> {
  try {
    const [campaign] = await db
      .select({
        maxUsers: launchOfferCampaigns.maxUsers,
        active: launchOfferCampaigns.active,
      })
      .from(launchOfferCampaigns)
      .where(eq(launchOfferCampaigns.code, LAUNCH_OFFER_CODE))
      .limit(1);

    if (!campaign) return null;

    const [countRow] = await db
      .select({ enrolled: count() })
      .from(launchOfferEnrollments)
      .where(eq(launchOfferEnrollments.campaignCode, LAUNCH_OFFER_CODE));

    const enrolled = Math.min(Number(countRow?.enrolled ?? 0), campaign.maxUsers);

    return {
      maxUsers: campaign.maxUsers,
      enrolled,
      remaining: Math.max(0, campaign.maxUsers - enrolled),
      active: campaign.active,
    };
  } catch {
    // Keep the marketplace available on preview environments before the campaign migration is applied.
    return null;
  }
}

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://chuobasket.vercel.app/#organization',
  name: 'Brell Company',
  url: 'https://chuobasket.vercel.app',
  logo: 'https://chuobasket.vercel.app/icons/chuobasket-pwa-20261209.png',
  founder: {
    '@type': 'Person',
    name: 'Elijah Bernard Mlemeta',
    jobTitle: 'CEO & Founder',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: 'buildwebtz@gmail.com',
    telephone: '+255784452159',
    availableLanguage: ['English', 'Swahili'],
    url: 'https://wa.me/255784452159',
  },
};

const applicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  '@id': 'https://chuobasket.vercel.app/#webapplication',
  name: 'ChuoBasket',
  alternateName: 'Chuobasket',
  url: 'https://chuobasket.vercel.app',
  applicationCategory: 'ShoppingApplication',
  operatingSystem: 'Any device with a modern web browser',
  inLanguage: ['en', 'sw'],
  description:
    'A Tanzania-focused multi-university student marketplace and campus community platform for buying and selling products, finding student services, messaging sellers, sharing learning resources, housing and campus information.',
  publisher: { '@id': 'https://chuobasket.vercel.app/#organization' },
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'TZS',
    description:
      'Browsing is free. The first 100 eligible accounts can publish up to five product listings free in total. Seller subscriptions and optional listing promotions are paid features.',
  },
};

function isMissingUserListingEventsTable(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;

  for (let depth = 0; depth < 6 && current && typeof current === 'object' && !seen.has(current); depth += 1) {
    seen.add(current);
    const candidate = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (
      candidate.code === '42P01' &&
      String(candidate.message ?? '').includes('user_listing_events')
    ) {
      return true;
    }
    current = candidate.cause;
  }

  return false;
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const [t, user, locale] = await Promise.all([
    getTranslations('Browse'),
    requireMarketplaceUser(),
    getLocale(),
  ]);
  const isSwahili = locale === 'sw';

  const search = (params.q ?? '').trim().slice(0, 100);
  const category = validCategories.includes(params.category as (typeof validCategories)[number])
    ? params.category!
    : '';
  const selectedUniversity = universities.find((item) => item.slug === params.university);
  const minPrice = params.min && /^[0-9]+$/.test(params.min) ? Number(params.min) : undefined;
  const maxPrice = params.max && /^[0-9]+$/.test(params.max) ? Number(params.max) : undefined;
  const requestedSort = params.sort === 'newest' || params.sort === 'price_asc' || params.sort === 'price_desc' || params.sort === 'recommended'
    ? params.sort
    : null;
  const sort: 'recommended' | 'newest' | 'price_asc' | 'price_desc' = requestedSort ?? (user ? 'recommended' : 'newest');
  const page = Math.max(1, Math.min(50, Number(params.page) || 1));

  const pageSize = 12;
  const conditions = [
    eq(listings.status, 'published'),
    // Test rows and drafts carry blank or placeholder titles; never show them in the feed.
    sql`length(btrim(${listings.title})) > 0`,
    notInArray(sql`lower(btrim(${listings.title}))`, placeholderTitles),
  ];

  if (selectedUniversity) conditions.push(eq(listings.universityId, selectedUniversity.id));
  if (search) {
    conditions.push(
      or(ilike(listings.title, `%${search}%`), ilike(listings.description, `%${search}%`))!,
    );
  }
  if (category) conditions.push(eq(listings.category, category as (typeof validCategories)[number]));
  if (minPrice !== undefined) conditions.push(gte(listings.priceTsh, minPrice));
  if (maxPrice !== undefined) conditions.push(lte(listings.priceTsh, maxPrice));

  const where = and(...conditions);
  const featuredPriority = desc(sql`(${listings.featuredUntil} > now())`);
  const boostedRecency = sql`coalesce(${listings.boostedAt}, ${listings.createdAt}) desc`;
  const recommendationScore = user
    ? sql<number>`(
        COALESCE((
          SELECT COUNT(*)::int
          FROM public.user_listing_events AS viewer_event
          INNER JOIN public.listings AS viewed_listing ON viewed_listing.id = viewer_event.listing_id
          WHERE viewer_event.user_id = ${user.id}
            AND viewer_event.event_type = 'view'
            AND viewer_event.created_at >= now() - interval '45 days'
            AND viewed_listing.category = ${listings.category}
        ), 0) * 2
        + COALESCE((
          SELECT COUNT(*)::int
          FROM public.favorites AS favorite
          INNER JOIN public.listings AS favorite_listing ON favorite_listing.id = favorite.listing_id
          WHERE favorite.user_id = ${user.id}
            AND favorite_listing.category = ${listings.category}
        ), 0) * 5
        + CASE
            WHEN ${listings.universityId} = ${user.universityId} THEN 4
            ELSE 0
          END
        + CASE WHEN ${listings.featuredUntil} > now() THEN 1 ELSE 0 END
      )`
    : sql<number>`0`;

  const orderBy =
    sort === 'price_asc'
      ? [featuredPriority, sql`${listings.priceTsh} asc`, boostedRecency]
      : sort === 'price_desc'
        ? [featuredPriority, sql`${listings.priceTsh} desc`, boostedRecency]
        : sort === 'recommended' && user
          ? [
              sql`${recommendationScore} desc`,
              featuredPriority,
              boostedRecency,
              sql`md5(${user.id}::text || ${listings.id}::text || current_date::text) asc`,
            ]
          : [featuredPriority, boostedRecency];

  const [rows, totalRows, favoriteRows, launchOfferStats] = await Promise.all([
    db.query.listings.findMany({
      where,
      orderBy,
      limit: pageSize * page,
      offset: 0,
      with: { images: true, owner: true, university: true },
    }).catch((error: unknown) => {
      // Keep the marketplace available while an older production database is awaiting this optional feed migration.
      if (
        !user ||
        sort !== 'recommended' ||
        !isMissingUserListingEventsTable(error)
      ) {
        throw error;
      }

      return db.query.listings.findMany({
        where,
        orderBy: [featuredPriority, boostedRecency],
        limit: pageSize * page,
        offset: 0,
        with: { images: true, owner: true, university: true },
      });
    }),
    db.select({ total: count() }).from(listings).where(where),
    user
      ? db
          .select({ listingId: favorites.listingId })
          .from(favorites)
          .where(eq(favorites.userId, user.id))
      : Promise.resolve([]),
    getLaunchOfferStats(),
  ]);

  const total = totalRows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const favoriteIds = favoriteRows.map((row) => row.listingId);

  const queryString = new URLSearchParams();
  if (search) queryString.set('q', search);
  if (category) queryString.set('category', category);
  if (selectedUniversity) queryString.set('university', selectedUniversity.slug);
  if (params.min) queryString.set('min', params.min);
  if (params.max) queryString.set('max', params.max);
  if (sort !== 'recommended') queryString.set('sort', sort);

  return (
    <main className="space-y-4 pb-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(applicationSchema) }} />

      {launchOfferStats?.active && launchOfferStats.remaining > 0 && (
        <FoundingOfferPill
          locale={isSwahili ? 'sw' : 'en'}
          remaining={launchOfferStats.remaining}
          total={launchOfferStats.maxUsers}
        />
      )}

      <MarketplaceToolbar
        category={category}
        maxPrice={params.max ?? ''}
        minPrice={params.min ?? ''}
        search={search}
        sort={sort}
        university={selectedUniversity?.slug ?? ''}
      />

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[17px] font-black tracking-tight text-ink sm:text-xl">
              {search
                ? isSwahili ? `Matokeo ya “${search}”` : `Results for “${search}”`
                : sort === 'recommended' && user
                  ? isSwahili ? 'Kwa ajili yako' : 'Fresh From Campus'
                  : isSwahili ? 'Mpya chuoni' : 'Fresh From Campus'}
            </h1>
            <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">
              {selectedUniversity ? `${selectedUniversity.acronym} · ${selectedUniversity.campus}` : isSwahili ? 'Vyuo vyote Tanzania' : 'All campuses in Tanzania'}
              <span aria-hidden="true"> · </span>
              {total.toLocaleString('en-US')} {isSwahili ? 'bidhaa' : 'listings'}
            </p>
          </div>
          {page > 1 && (
            <span className="pb-0.5 text-[10px] font-bold text-ink-muted">
              {isSwahili ? `Ukurasa ${page}` : `Page ${page}`}
            </span>
          )}
        </div>

        {rows.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {rows.map((item) => (
              <ListingCard
                favoriteIds={favoriteIds}
                key={item.id}
                listing={item}
                loggedIn={Boolean(user)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-divider bg-white px-5 py-12 text-center">
            <div className="mx-auto grid size-11 place-items-center rounded-xl bg-brand-100 text-brand-700">
              <Shapes aria-hidden="true" className="size-5" />
            </div>
            <h2 className="mx-auto mt-3 max-w-xs text-sm font-extrabold text-ink">
              {isSwahili
                ? 'Hakuna bidhaa za chuo hapa bado — Kuwa wa kwanza kuweka bidhaa yako!'
                : 'No campus listings found here yet — Be the first to post an item!'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-ink-muted">
              {isSwahili
                ? 'Bidhaa zote hapa zinatoka kwa wanafunzi halisi.'
                : 'Every listing here comes from a real student.'}
            </p>
            <Link
              className="mt-4 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-brand-700 px-5 text-xs font-extrabold text-white transition hover:bg-brand-800"
              href="/sell"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              {isSwahili ? 'Weka Bidhaa' : 'Sell an Item'}
            </Link>
          </div>
        )}

        {totalPages > 1 && page < totalPages && (
          <nav aria-label={t('pagination')} className="flex justify-center pt-2">
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0F172A] px-5 text-xs font-extrabold text-white transition hover:bg-slate-800"
              href={`/?${queryString.toString()}${queryString.toString() ? '&' : ''}page=${page + 1}`}
            >
              {isSwahili ? 'Ona bidhaa zaidi' : 'Load more products'}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </nav>
        )}
      </section>
    </main>
  );
}
