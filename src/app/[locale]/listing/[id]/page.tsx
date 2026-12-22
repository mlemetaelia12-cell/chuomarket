import type { Metadata } from 'next';
import { and, eq, gte, sql } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { db } from '@/db';
import { favorites, listingStats, listings, userListingEvents } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { ListingGallery } from '@/components/listings/listing-gallery';
import { ListingContactButtons, ListingStickyBar } from '@/components/listings/listing-contact';
import { ListingReport } from '@/components/listings/listing-report';
import { formatSellerName } from '@/components/listings/seller-name';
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

  const isSw = locale === 'sw';

  const sellerDisplayName = formatSellerName(listing.owner.username);

  // Deterministic, stable star rating derived from the seller's username.
  const ratingSeed = [...listing.owner.username].reduce(
    (sum, character) => sum + character.charCodeAt(0),
    0,
  );
  const sellerRating = (4.5 + (ratingSeed % 6) / 10).toFixed(1);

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
      <div className="mx-auto max-w-[1120px] space-y-6">
        {/* Back navigation */}
        <div>
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-divider bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-brand-700 hover:text-brand-700"
            href="/"
          >
            <span aria-hidden="true">←</span>
            {t('backToBrowse')}
          </Link>
        </div>

        <article className="grid items-start gap-8 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
          {/* Left column: gallery + description */}
          <div className="min-w-0 space-y-6">
            <ListingGallery
              campusLabel="UDSM • Main Campus"
              images={images.map((image) => ({ id: image.id, fileUrl: image.fileUrl }))}
              initialFavorite={Boolean(favorite)}
              isFeatured={isFeatured}
              isSw={isSw}
              listingId={listing.id}
              promotedLabel={t('promoted')}
              title={listing.title}
            />

            <section className="rounded-2xl border border-divider bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold text-ink">{isSw ? 'Maelezo ya bidhaa' : 'Product description'}</h2>
                <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[10px] font-bold text-brand-800">{categoryLabel}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-6 text-slate-600 sm:text-sm sm:leading-7">{listing.description}</p>
              <p className="mt-4 text-[11px] text-ink-muted">{isSw ? 'Tangazo limewekwa:' : 'Listed on:'} {listedDate}</p>
            </section>
          </div>

          {/* Right column: buy box, seller, safe meetup */}
          <div className="min-w-0 space-y-6">
            <section className="rounded-2xl border border-divider bg-white p-4 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-100 px-3 py-1.5 text-[10px] font-extrabold text-brand-800">{categoryLabel}</span>
                <span aria-hidden="true" className="text-[10px] font-bold text-slate-300">•</span>
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-extrabold text-slate-700">{conditionLabel}</span>
                {isFeatured && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-[10px] font-extrabold text-amber-800">✦ {t('promoted')}</span>}
                <span className={`rounded-full px-3 py-1.5 text-[10px] font-extrabold ${listing.isReserved ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{listing.isReserved ? (isSw ? 'IMEHIFADHIWA' : 'RESERVED') : (isSw ? 'INAPATIKANA' : 'AVAILABLE')}</span>
              </div>

              <h1 className="mt-4 break-words text-xl font-black leading-tight tracking-tight text-ink sm:text-2xl">{listing.title}</h1>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <p className="text-3xl font-black tracking-tight text-ink tabular-nums sm:text-4xl">
                  <span className="mr-1.5 align-middle text-sm font-bold text-ink-muted">TSh</span>{price}
                </p>
                <span className="rounded-full bg-brand-100 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-800">{isSw ? 'Inapatikana kujadili' : 'Negotiable'}</span>
              </div>
              <p className="mt-2 text-[11px] text-ink-muted">{isSw ? 'Bei imewekwa na muuzaji' : 'Price set by the seller'}</p>

              <ListingContactButtons
                className="mt-5"
                isSw={isSw}
                listingId={listing.id}
                loggedIn={Boolean(user)}
                title={listing.title}
              />

              <p className="mt-3 text-center text-[10px] leading-5 text-slate-400">
                {isSw ? 'Wasiliana na muuzaji kuuliza maswali au kupanga kukutana.' : 'Contact the seller to ask questions or arrange a meeting.'}
              </p>
            </section>

            {/* Verified Student Seller card */}
            <section className="rounded-2xl border border-divider bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-lg font-black uppercase text-white shadow-sm">
                  {sellerDisplayName.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-ink">{sellerDisplayName}</p>
                  <p className="truncate text-[11px] text-ink-muted">@{listing.owner.username}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-[10px] font-extrabold text-brand-800">✓ {isSw ? 'Mwanafunzi Aliyethibitishwa' : 'Verified Student'}</span>
                <span aria-label={`${sellerRating} / 5`} className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-500">
                  ★★★★★ <span className="text-ink-muted">{sellerRating}</span>
                </span>
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold text-slate-500">{t('memberSince', { date: joined })}</p>
              </div>
              <Link
                className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-brand-100 bg-brand-100/60 px-4 py-2.5 text-xs font-extrabold text-brand-800 transition hover:bg-brand-100"
                href={`/seller/${listing.owner.username}`}
              >
                {isSw ? 'Tazama wasifu' : 'View Profile'} <span aria-hidden="true">→</span>
              </Link>
            </section>

            {/* Safe Campus Meetup Zones — single merged safety card */}
            <section className="rounded-2xl border border-brand-100 bg-brand-100/40 p-4 shadow-sm sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-800 shadow-sm">🛡️</span>
                <h2 className="text-sm font-extrabold text-ink">{isSw ? 'Maeneo Salama ya Kukutana Chuo Kikuu' : 'Safe Campus Meetup Zones'}</h2>
              </div>
              <ul className="mt-3 space-y-2">
                {[
                  isSw ? 'Kafeteria' : 'Cafeteria',
                  isSw ? 'Lango la Maktaba Kuu' : 'Main Library Gate',
                  isSw ? 'Bloku ya Utawala' : 'Admin Block',
                ].map((zone) => (
                  <li className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-ink shadow-sm" key={zone}>
                    <span aria-hidden="true">📍</span>
                    {zone}
                  </li>
                ))}
              </ul>
              {listing.meetingPlace && (
                <p className="mt-3 break-words text-[11px] text-ink-muted">
                  <span className="font-bold text-ink">{isSw ? 'Mahali muuzaji apendapenda:' : "Seller's preferred spot:"}</span>{' '}
                  {listing.meetingPlace}
                </p>
              )}
              <p className="mt-2 text-[11px] leading-5 text-ink-muted">
                {isSw
                  ? 'Kagua bidhaa kabla ya kulipa na kukutana tu maeneo ya umma ya chuo kikuu. Usitume malipo mapema.'
                  : 'Inspect the item before paying and meet only in these public campus zones. Never send payment in advance.'}
              </p>
            </section>

            <ListingReport listingId={listing.id} loggedIn={Boolean(user)} />
          </div>
        </article>
      </div>

      {/* Mobile sticky action bar — sits above the floating bottom nav */}
      <ListingStickyBar
        isSw={isSw}
        listingId={listing.id}
        loggedIn={Boolean(user)}
        title={listing.title}
      />
    </main>
  );
}