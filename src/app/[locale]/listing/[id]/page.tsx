
import Image from 'next/image';
import type { Metadata } from 'next';
import { and, eq, gte, sql } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { db } from '@/db';
import { favorites, listingStats, listings, userListingEvents } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { ListingInteractions } from '@/components/browse/listing-interactions';
import { Link } from '@/i18n/navigation';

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

type Props = {
  params: Promise<{ id: string; locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, locale } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return { title: 'Product not found | ChuoBasket' };
  }
  const listing = await db.query.listings.findFirst({
    where: and(eq(listings.id, id), eq(listings.status, 'published')),
    columns: { id: true, title: true, description: true, priceTsh: true },
    with: { images: { columns: { fileUrl: true } }, owner: { columns: { username: true, banned: true } } },
  });
  if (!listing || !listing.owner || listing.owner.banned) return { title: 'Product not found | ChuoBasket' };
  const base = 'https://chuobasket.vercel.app';
  const url = base + '/' + (locale || 'en') + '/listing/' + listing.id;
  const description = listing.description.slice(0, 155) || ("View " + listing.title + " on ChuoBasket, Tanzania's student marketplace.");
  const image = listing.images[0]?.fileUrl;
  return {
    title: listing.title + ' | ChuoBasket',
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'ChuoBasket', title: listing.title, description, url, ...(image ? { images: [{ url: image, alt: listing.title }] } : {}) },
    twitter: { card: 'summary_large_image', title: listing.title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function ListingDetailPage({ params }: Props) {
  const { id } = await params;

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    )
  ) {
    notFound();
  }

  const [user, locale, t] = await Promise.all([
    requireMarketplaceUser(),
    getLocale(),
    getTranslations('Browse'),
  ]);

  const listing = await db.query.listings.findFirst({
    where: and(
      eq(listings.id, id),
      eq(listings.status, 'published'),
    ),
    with: {
      images: true,
      owner: true,
    },
  });

  if (!listing || !listing.owner || listing.owner.banned) {
    notFound();
  }

  await db
    .insert(listingStats)
    .values({
      listingId: listing.id,
      views: 1,
    })
    .onConflictDoUpdate({
      target: listingStats.listingId,
      set: {
        views: sql`${listingStats.views} + 1`,
        updatedAt: new Date(),
      },
    });

  if (user && listing.ownerId !== user.id) {
    try {
      const recentCutoff = new Date(Date.now() - 6 * 60 * 60 * 1000);
      const [recentView] = await db.select({ id: userListingEvents.id })
        .from(userListingEvents)
        .where(and(
          eq(userListingEvents.userId, user.id),
          eq(userListingEvents.listingId, listing.id),
          eq(userListingEvents.eventType, 'view'),
          gte(userListingEvents.createdAt, recentCutoff),
        ))
        .limit(1);
      if (!recentView) {
        await db.insert(userListingEvents).values({
          userId: user.id,
          listingId: listing.id,
          eventType: 'view',
        });
      }
    } catch (error) {
      // Recommendation tracking is optional; it must never prevent a listing from opening.
      if (!isMissingUserListingEventsTable(error)) throw error;
    }
  }

  const favorite = user
    ? await db.query.favorites.findFirst({
        where: and(
          eq(favorites.userId, user.id),
          eq(favorites.listingId, listing.id),
        ),
      })
    : null;

  const images = [...listing.images].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  const conditionLabel = t(`conditions.${listing.condition}`);

  const price = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(listing.priceTsh);

  const listedDate = listing.createdAt.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const joined = listing.owner.createdAt.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
  });

  let categoryLabel = t('categories.other');

  switch (listing.category) {
    case 'books':
      categoryLabel = t('categories.books');
      break;
    case 'electronics':
      categoryLabel = t('categories.electronics');
      break;
    case 'clothes':
      categoryLabel = t('categories.clothes');
      break;
    case 'utensils':
      categoryLabel = t('categories.utensils');
      break;
  }

  const isFeatured =
    listing.featuredUntil !== null &&
    listing.featuredUntil > new Date();

  return (
    <main className="min-h-screen bg-canvas px-4 pb-32 pt-6 text-ink sm:px-6 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: listing.title,
        description: listing.description,
        sku: listing.id,
        image: images.map((image) => image.fileUrl),
        brand: { '@type': 'Brand', name: 'ChuoBasket' },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'TZS',
          price: listing.priceTsh,
          availability: 'https://schema.org/InStock',
          url: 'https://chuobasket.vercel.app/' + locale + '/listing/' + listing.id,
        },
      }).replace(/</g, '\\u003c') }} />
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Back navigation */}
        <div>
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-divider bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-violet hover:text-violet"
            href="/"
          >
            <span aria-hidden="true">←</span>
            {t('backToBrowse')}
          </Link>
        </div>

        <article className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.88fr)_minmax(245px,0.66fr)] xl:gap-5">
          {/* Product gallery and description */}
          <div className="min-w-0 space-y-4">
            <section aria-label="Product images" className="overflow-hidden rounded-[26px] border border-divider bg-white p-2 shadow-sm sm:p-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-gradient-to-br from-slate-50 to-slate-100">
                {images.length > 0 ? (
                  <Image
                    alt={listing.title}
                    className="object-contain"
                    fill
                    priority
                    sizes="(max-width: 1279px) 100vw, 42vw"
                    src={images[0].fileUrl}
                    unoptimized
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-brand-950 via-brand-900 to-violet-700 text-white">
                    <span className="text-5xl">✦</span>
                    <p className="mt-3 text-xs font-black tracking-[0.2em]">CHUOBASKET™</p>
                  </div>
                )}
                {isFeatured && <span className="absolute left-3 top-3 rounded-full bg-brand-950/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg backdrop-blur">✦ {t('promoted')}</span>}
                <span className="absolute bottom-3 right-3 rounded-lg border border-white/70 bg-white/90 px-2.5 py-1.5 text-[9px] font-extrabold text-slate-600 shadow-sm">CHUOBASKET™</span>
              </div>
              {images.length > 1 && (
                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {images.slice(1).map((image, index) => (
                    <div className="relative aspect-square overflow-hidden rounded-xl border border-divider bg-slate-50" key={image.id}>
                      <Image alt={`${listing.title} ${index + 2}`} className="object-contain p-1" fill sizes="110px" src={image.fileUrl} unoptimized />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[22px] border border-divider bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-brand-700">CHUOBASKET™</p>
                  <h2 className="mt-1 text-sm font-extrabold text-ink">{locale === 'sw' ? 'Maelezo ya bidhaa' : 'Product description'}</h2>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-bold text-slate-600">{categoryLabel}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-6 text-slate-600 sm:text-sm sm:leading-7">{listing.description}</p>
              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">📍</span>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{t('meetingPlace')}</p>
                  <p className="mt-1 break-words text-xs font-bold text-ink">{listing.meetingPlace}</p>
                </div>
              </div>
              <p className="mt-3 text-[9px] text-slate-400">{locale === 'sw' ? 'Tangazo limewekwa:' : 'Listed on:'} {listedDate}</p>
            </section>
          </div>

          {/* Product information and action panel */}
          <section className="min-w-0 rounded-[26px] border border-divider bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand-50 px-3 py-1.5 text-[10px] font-extrabold text-brand-700">{categoryLabel}</span>
              {isFeatured && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-[10px] font-extrabold text-amber-800">✦ {t('promoted')}</span>}
              <span className={`rounded-full px-3 py-1.5 text-[10px] font-extrabold ${listing.isReserved ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{listing.isReserved ? (locale === 'sw' ? 'IMEHIFADHIWA' : 'RESERVED') : (locale === 'sw' ? 'INAPATIKANA' : 'AVAILABLE')}</span>
            </div>
            <h1 className="mt-4 break-words text-xl font-black leading-tight tracking-tight text-ink sm:text-2xl">{listing.title}</h1>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="text-[10px] font-semibold text-slate-500">{locale === 'sw' ? 'Hali ya bidhaa' : 'Product condition'}</span>
              <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-extrabold text-slate-700 shadow-sm">{conditionLabel}</span>
            </div>
            <div className="mt-4 rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-violet-50 p-4 sm:p-5">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">{locale === 'sw' ? 'Bei ya bidhaa' : 'Asking price'}</p>
              <p className="mt-2 break-words text-3xl font-black tracking-tight text-brand-950 sm:text-4xl">
                <span className="mr-1 text-sm font-bold text-slate-500">TSh</span>{price}
              </p>
              <p className="mt-2 text-[10px] text-slate-500">{locale === 'sw' ? 'Bei imewekwa na muuzaji' : 'Price set by the seller'}</p>
            </div>
            <div className="mt-4 flex items-center gap-2 text-[10px] text-slate-500">
              <span className="flex size-8 items-center justify-center rounded-xl bg-slate-100">📅</span>
              <span>{locale === 'sw' ? 'Iliwekwa' : 'Posted'} {listedDate}</span>
            </div>
            <div className="mt-5 border-t border-divider pt-4">
              <h2 className="mb-3 text-xs font-extrabold text-ink">{locale === 'sw' ? 'Unapendelea bidhaa hii?' : 'Interested in this item?'}</h2>
              <ListingInteractions initialFavorite={Boolean(favorite)} listingId={listing.id} loggedIn={Boolean(user)} title={listing.title} />
              <p className="mt-3 text-center text-[10px] leading-5 text-slate-400">
                {locale === 'sw' ? 'Wasiliana na muuzaji kuuliza maswali au kupanga kukutana.' : 'Contact the seller to ask questions or arrange a meeting.'}
              </p>
            </div>
          </section>

          {/* Seller and safe-exchange information */}
          <aside className="min-w-0 space-y-4 xl:sticky xl:top-24">
            <section className="rounded-[24px] border border-divider bg-white p-4 shadow-sm sm:p-5">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-brand-700">{t('sellerProfile')}</p>
              <div className="mt-4 flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-950 to-violet text-lg font-black uppercase text-white shadow-sm">{listing.owner.username.charAt(0)}</div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">@{listing.owner.username}</p>
                  <p className="mt-1 text-[10px] text-slate-500">{t('seller')}</p>
                </div>
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <p className="text-[9px] font-semibold text-slate-400">{t('memberSince', { date: joined })}</p>
              </div>
              <Link className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-[10px] font-extrabold text-brand-700 transition hover:bg-brand-100" href={`/seller/${listing.owner.username}`}>
                {t('sellerProfile')} <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section className="relative isolate overflow-hidden rounded-[24px] bg-cinematic-gradient p-4 text-white shadow-cinematic sm:p-5">
              <div className="pointer-events-none absolute -right-12 -top-12 -z-10 size-40 rounded-full bg-violet/35 blur-3xl" />
              <div className="relative flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/10">🛡️</span>
                <h2 className="text-xs font-extrabold">{t('safetyTitle')}</h2>
              </div>
              <p className="relative mt-3 text-[10px] leading-5 text-white/70">{t('safetySummary')}</p>
              <div className="relative mt-3 space-y-2.5">
                {[t('safetyMeet'), t('safetyInspect'), t('safetyPayment'), t('safetyPrivacy')].map((item) => (
                  <div className="flex gap-2 text-[10px] leading-4 text-white/85" key={item}>
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-lime text-[9px] font-black text-brand-950">✓</span>
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            </section>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
              <p className="text-xs font-extrabold text-amber-950">{locale === 'sw' ? 'Nunua kwa umakini.' : 'Shop with confidence.'}</p>
              <p className="mt-1 text-[10px] leading-5 text-amber-900/75">{locale === 'sw' ? 'Kagua bidhaa kabla ya kulipa na tumia maeneo salama ya kukutana.' : 'Inspect items before paying and choose safe public meeting places.'}</p>
            </div>
          </aside>
        </article>
      </div>
    </main>
  );
}
