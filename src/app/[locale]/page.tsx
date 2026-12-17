import { and, count, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import {
  ArrowRight,
  BookOpen,
  CookingPot,
  Laptop,
  Shapes,
  Shirt,
  Sparkles,
} from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { db } from '@/db';
import { favorites, launchOfferCampaigns, launchOfferEnrollments, listings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { BrowseFilters } from '@/components/browse/browse-filters';
import { IntelligentProductSearch } from '@/components/browse/intelligent-product-search';
import { ListingCard } from '@/components/browse/listing-card';
import { ChristmasWelcome } from '@/components/branding/christmas-welcome';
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

const categoryIcons = {
  books: BookOpen,
  electronics: Laptop,
  clothes: Shirt,
  utensils: CookingPot,
  other: Shapes,
} as const;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const [t, auth, user, locale] = await Promise.all([
    getTranslations('Browse'),
    getTranslations('Auth'),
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
  const conditions = [eq(listings.status, 'published')];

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

  const featuredConditions = [
    eq(listings.status, 'published'),
    sql`${listings.featuredUntil} > now()`,
  ];
  if (selectedUniversity) {
    featuredConditions.push(eq(listings.universityId, selectedUniversity.id));
  }

  const [featured, rows, totalRows, favoriteRows, launchOfferStats] = await Promise.all([
    db.query.listings.findMany({
      where: and(...featuredConditions),
      orderBy: [desc(listings.featuredUntil)],
      limit: 4,
      with: { images: true },
    }),
    db.query.listings.findMany({
      where,
      orderBy,
      limit: pageSize * page,
      offset: 0,
      with: { images: true },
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
        with: { images: true },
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
  if (sort !== 'newest') queryString.set('sort', sort);

  const categoryBase = new URLSearchParams(queryString.toString());
  categoryBase.delete('category');

  return (
    <main className="space-y-6 pb-8 sm:space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(applicationSchema) }} />
      <ChristmasWelcome locale={isSwahili ? "sw" : "en"} />
      {/* Compact hybrid hero: marketplace clarity with a social, campus-first feel. */}
      <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#101D3A] px-5 py-6 text-white shadow-xl shadow-indigo-950/10 sm:px-8 sm:py-8 lg:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-28 -z-10 size-80 rounded-full bg-cyan-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 left-1/3 -z-10 size-72 rounded-full bg-violet-500/30 blur-3xl"
        />
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-100 backdrop-blur">
              <Sparkles className="size-3.5" />
              {isSwahili ? 'SOKO LA WANAFUNZI' : 'THE CAMPUS MARKETPLACE'}
            </div>
            <h1 className="mt-4 max-w-xl text-[1.8rem] font-black leading-[1.08] tracking-tight sm:text-4xl">
              {isSwahili ? (
                <>Nunua. Uza. <span className="text-cyan-300">Ungana.</span></>
              ) : (
                <>Find your next <span className="text-cyan-300">campus favourite.</span></>
              )}
            </h1>
            <p className="mt-3 max-w-lg text-xs leading-6 text-slate-300 sm:text-sm">
              {isSwahili
                ? 'Gundua bidhaa na huduma kutoka kwa wanafunzi katika vyuo mbalimbali Tanzania.'
                : 'Discover useful finds, student sellers and campus services across Tanzania.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#14264B] shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-cyan-50"
                href={user ? '/sell' : '/signup'}
              >
                {user
                  ? isSwahili ? 'Uza bidhaa' : 'Start selling'
                  : auth('signupAction')}
                <ArrowRight className="size-3.5" />
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-[10px] font-semibold text-slate-200">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                {selectedUniversity
                  ? selectedUniversity.acronym
                  : isSwahili ? 'Vyuo mbalimbali' : 'Multiple campuses'}
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 sm:grid sm:grid-cols-2 sm:gap-2">
            <div className="flex size-20 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.07] text-cyan-200 backdrop-blur">
              <ShoppingBagIcon />
            </div>
            <div className="mt-5 flex size-20 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.07] text-violet-200 backdrop-blur">
              <Sparkles className="size-8" />
            </div>
          </div>
        </div>
      </section>

      {launchOfferStats?.active && launchOfferStats.remaining > 0 && (
        <section
          aria-label={isSwahili ? 'Ofa ya uzinduzi wa ChuoBasket' : 'ChuoBasket launch offer'}
          className="relative overflow-hidden rounded-[24px] border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-pink-50 p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-800">
                {isSwahili ? 'OFa MAALUM YA UZINDUZI' : 'FOUNDING MEMBER LAUNCH OFFER'}
              </p>
              <h2 className="mt-1 text-lg font-black tracking-tight text-slate-950 sm:text-xl">
                {isSwahili ? 'Bidhaa 5 bure kwa watu 100 wa kwanza' : '5 free product listings for the first 100 users'}
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-slate-700">
                {launchOfferStats.remaining > 0
                  ? isSwahili
                    ? `Nafasi ${launchOfferStats.remaining} kati ya ${launchOfferStats.maxUsers} zimebaki. Akaunti zinazostahili zinaweza kuchapisha bidhaa tano bure kwa jumla. Tangazo la bure lililotumika kabla ya ofa linahesabiwa ndani ya matano hayo.`
                    : `${launchOfferStats.remaining} of ${launchOfferStats.maxUsers} places remain. Eligible accounts can publish five product listings free in total. Any lifetime free listing used before the offer counts toward the five.`
                  : isSwahili
                    ? 'Nafasi zote 100 zimejazwa. Wanachama waliopata ofa wataendelea kutumia haki yao ya bidhaa tano; akaunti nyingine zitafuata utaratibu wa kawaida.'
                    : 'All 100 places have been claimed. Founding members keep their five-listing allowance; other accounts follow the standard seller offer.'}
              </p>
              <p className="mt-1 text-[10px] leading-4 text-slate-500">
                {isSwahili
                  ? 'Baada ya haki ya ofa kutumika, mipango ya kawaida ya wauzaji na matangazo ya ziada itaendelea kama ilivyo.'
                  : 'After the free allowance is used, standard seller plans and optional promotions continue as usual.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
              <div className="min-w-[110px]">
                <p className="text-right text-2xl font-black tabular-nums text-amber-800">
                  {launchOfferStats.remaining}
                </p>
                <p className="text-right text-[9px] font-bold uppercase tracking-wide text-slate-600">
                  {isSwahili ? 'nafasi zimebaki' : 'places remaining'}
                </p>
              </div>
              <Link
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-4 py-2 text-[11px] font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800"
                href={user ? '/sell' : '/signup'}
              >
                {isSwahili ? 'Anza sasa' : 'Get started'}
              </Link>
            </div>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-amber-100" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-pink-500"
              style={{ width: `${(launchOfferStats.enrolled / launchOfferStats.maxUsers) * 100}%` }}
            />
          </div>
        </section>
      )}

      {/* Existing server-side search and all marketplace filters are preserved. */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-brand-700">
              {isSwahili ? 'GUNDUA SOKO' : 'DISCOVER'}
            </p>
            <h2 className="mt-1 text-base font-extrabold tracking-tight text-ink">
              {isSwahili ? 'Unatafuta nini leo?' : 'What are you looking for?'}
            </h2>
          </div>
          <span className="pb-0.5 text-[10px] font-semibold text-ink-muted">
            {t('resultsCount', { count: total })}
          </span>
        </div>
        <BrowseFilters
          category={category}
          maxPrice={params.max ?? ''}
          minPrice={params.min ?? ''}
          search={search}
          sort={sort}
          university={selectedUniversity?.slug ?? ''}
        />
        <IntelligentProductSearch
          category={category}
          locale={isSwahili ? 'sw' : 'en'}
          university={selectedUniversity?.slug ?? ''}
        />
      </section>

      {/* Fast category shortcuts keep the feed compact and easy to scan. */}
      <nav aria-label={isSwahili ? 'Vikundi vya bidhaa' : 'Product categories'} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
        <Link
          className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[11px] font-bold transition ${!category ? 'border-[#172B55] bg-[#172B55] text-white shadow-sm' : 'border-divider bg-white text-ink-muted hover:border-brand-300 hover:text-brand-700'}`}
          href={`/?${categoryBase.toString()}`}
        >
          <Shapes className="size-3.5" />
          {isSwahili ? 'Zote' : 'All'}
        </Link>
        {validCategories.map((item) => {
          const Icon = categoryIcons[item];
          const next = new URLSearchParams(categoryBase.toString());
          next.set('category', item);
          return (
            <Link
              aria-current={category === item ? 'page' : undefined}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[11px] font-bold transition ${category === item ? 'border-[#172B55] bg-[#172B55] text-white shadow-sm' : 'border-divider bg-white text-ink-muted hover:border-brand-300 hover:text-brand-700'}`}
              href={`/?${next.toString()}`}
              key={item}
            >
              <Icon className="size-3.5" />
              {t(`categories.${item}`)}
            </Link>
          );
        })}
      </nav>

      {featured.length > 0 && (
        <section id="chuo-basket-products" className="space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.17em] text-violet">
                {isSwahili ? 'IMECHAGULIWA KWA AJILI YAKO' : 'CAMPUS SPOTLIGHT'}
              </p>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                {t('featured')}
              </h2>
            </div>
            <span className="rounded-full bg-violet-soft px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-violet-dark">
              {t('promoted')}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
            {featured.map((item) => (
              <ListingCard
                favoriteIds={favoriteIds}
                key={item.id}
                listing={item}
                loggedIn={Boolean(user)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.17em] text-brand-700">
              {sort === 'recommended' && user ? (isSwahili ? 'VIMECHAGULIWA KWA AJILI YAKO' : 'PERSONALISED FOR YOU') : (isSwahili ? 'VITU VIPYA SOKONI' : 'FRESH FROM CAMPUS')}
            </p>
            <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
              {sort === 'recommended' && user ? (isSwahili ? 'Kwa ajili yako' : 'For you') : t('latest')}
            </h2>
          </div>
          <span className="text-[10px] font-semibold text-ink-muted">
            {t('resultsCount', { count: total })}
          </span>
        </div>

        {rows.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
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
          <div className="rounded-2xl border border-divider bg-white px-5 py-10 text-center shadow-sm">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-violet-soft text-violet">
              <Shapes className="size-6" />
            </div>
            <h3 className="mt-3 text-sm font-extrabold text-ink">{t('noResults')}</h3>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-ink-muted">
              {isSwahili
                ? 'Jaribu kubadilisha utafutaji au vichujio ili kuona bidhaa nyingine.'
                : 'Try changing your search or filters to discover other listings.'}
            </p>
          </div>
        )}

        {totalPages > 1 && page < totalPages && (
          <nav aria-label={t('pagination')} className="flex justify-center pt-2">
            <Link
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#172B55] px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-brand-800"
              href={`/?${queryString.toString()}${queryString.toString() ? '&' : ''}page=${page + 1}`}
            >
              {isSwahili ? 'Ona bidhaa zaidi' : 'Load more products'}
              <ArrowRight className="size-3.5" />
            </Link>
          </nav>
        )}
      </section>

      <aside className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/80 px-3.5 py-3 sm:px-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
          <ShieldIcon />
        </span>
        <div className="min-w-0">
          <h2 className="text-xs font-extrabold text-emerald-950">{t('safetyTitle')}</h2>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-emerald-900/75">
            {t('safetySummary')}
          </p>
        </div>
      </aside>
    </main>
  );
}

function ShoppingBagIcon() {
  return <span aria-hidden="true" className="text-3xl">🛍️</span>;
}

function ShieldIcon() {
  return <span aria-hidden="true" className="text-lg">🛡️</span>;
}
