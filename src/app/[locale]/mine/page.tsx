
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  lte,
  sql,
} from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Eye,
  MessageCircle,
  Package,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

import { db } from '@/db';
import {
  listingStats,
  listings,
  orders,
  plans,
  reports,
  subscriptions,
} from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { Link } from '@/i18n/navigation';
import { ListingStatusTabs } from '@/components/dashboard/listing-status-tabs';
import { BrellCard } from '@/components/payments/brell-card';

const DAY_MS = 86_400_000;

export default async function MyListingsPage() {
  const [user, locale] = await Promise.all([
    requireMarketplaceUser(),
    getLocale(),
  ]);

  if (!user) {
    redirect(`/${locale}/login`);
  }

  const [t, pt] = await Promise.all([
    getTranslations('Dashboard'),
    getTranslations('Payments'),
  ]);

  const now = new Date();

  const [rows, activePlans, openReports, recentPayments] =
    await Promise.all([
      // Seller listings and statistics.
      db
        .select({
          id: listings.id,
          title: listings.title,
          priceTsh: listings.priceTsh,
          status: listings.status,

          imageUrl: sql<string | null>`
            (
              SELECT li.file_url
              FROM listing_images li
              WHERE li.listing_id = ${listings.id}
              ORDER BY li.sort_order ASC
              LIMIT 1
            )
          `,

          views: sql<number>`
            coalesce(${listingStats.views}, 0)
          `,

          whatsappClicks: sql<number>`
            coalesce(${listingStats.whatsappClicks}, 0)
          `,

          featuredUntil: listings.featuredUntil,
          boostedAt: listings.boostedAt,
        })
        .from(listings)
        .leftJoin(
          listingStats,
          eq(listingStats.listingId, listings.id),
        )
        .where(eq(listings.ownerId, user.id))
        .orderBy(desc(listings.createdAt)),

      // Only a subscription that has started and has not expired.
      db
        .select({
          until: subscriptions.subscriptionUntil,
          startsAt: subscriptions.startsAt,
          planName: plans.name,
          durationDays: plans.durationDays,
        })
        .from(subscriptions)
        .innerJoin(
          plans,
          eq(subscriptions.planId, plans.id),
        )
        .where(
          and(
            eq(subscriptions.userId, user.id),
            lte(subscriptions.startsAt, now),
            gt(subscriptions.subscriptionUntil, now),
          ),
        )
        .orderBy(desc(subscriptions.startsAt))
        .limit(1),

      // Open listing reports.
      db
        .select({
          id: reports.id,
          title: listings.title,
        })
        .from(reports)
        .innerJoin(
          listings,
          eq(reports.listingId, listings.id),
        )
        .where(
          and(
            eq(listings.ownerId, user.id),
            inArray(reports.status, ['open', 'reviewing']),
          ),
        )
        .limit(5),

      // Recent payments.
      db
        .select({
          id: orders.id,
          type: orders.type,
          amountTsh: orders.amountTsh,
          status: orders.status,
          createdAt: orders.createdAt,
          receiptNumber: orders.receiptNumber,
          planName: plans.name,
        })
        .from(orders)
        .leftJoin(
          plans,
          eq(orders.planId, plans.id),
        )
        .where(eq(orders.userId, user.id))
        .orderBy(desc(orders.createdAt))
        .limit(3),
    ]);

  const currentPlan = activePlans[0];

  const daysRemaining = currentPlan
    ? Math.max(
        0,
        Math.ceil(
          (currentPlan.until.getTime() - now.getTime()) / DAY_MS,
        ),
      )
    : 0;

  const planDuration = currentPlan?.durationDays ?? 1;

  const progress = currentPlan
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round((daysRemaining / planDuration) * 100),
        ),
      )
    : 0;

  const counts = {
    published: rows.filter((item) => item.status === 'published').length,
    draft: rows.filter((item) => item.status === 'draft').length,
    sold: rows.filter((item) => item.status === 'sold').length,
    hidden: rows.filter((item) => item.status === 'hidden').length,
  };
  const totalViews = rows.reduce((sum, item) => sum + Number(item.views), 0);
  const totalWhatsappClicks = rows.reduce((sum, item) => sum + Number(item.whatsappClicks), 0);

  const items = rows.map((item) => ({
    id: item.id,
    title: item.title,
    priceTsh: item.priceTsh,
    status: item.status,
    imageUrl: item.imageUrl,
    views: Number(item.views),
    whatsappClicks: Number(item.whatsappClicks),

    featured: Boolean(
      item.featuredUntil && item.featuredUntil > now,
    ),

    featuredUntilLabel: item.featuredUntil
      ? item.featuredUntil.toLocaleDateString(locale)
      : null,

    boostedAtLabel: item.boostedAt
      ? item.boostedAt.toLocaleString(locale)
      : null,
  }));

  const endingSoon = Boolean(
    currentPlan && daysRemaining <= 3,
  );

  const statCards = [
    {
      key: 'published',
      label: t('counts.published'),
      value: counts.published,
      icon: Package,
      iconClass: 'bg-emerald-50 text-emerald-700',
    },
    {
      key: 'draft',
      label: t('counts.draft'),
      value: counts.draft,
      icon: Clock3,
      iconClass: 'bg-amber-50 text-amber-700',
    },
    {
      key: 'sold',
      label: t('counts.sold'),
      value: counts.sold,
      icon: CheckCircle2,
      iconClass: 'bg-violet/10 text-violet',
    },
    {
      key: 'hidden',
      label: t('counts.hidden'),
      value: counts.hidden,
      icon: Eye,
      iconClass: 'bg-slate-100 text-slate-600',
    },
    {
      key: 'views',
      label: t('views'),
      value: totalViews,
      icon: Eye,
      iconClass: 'bg-sky-50 text-sky-700',
    },
    {
      key: 'whatsappClicks',
      label: t('whatsappClicks'),
      value: totalWhatsappClicks,
      icon: MessageCircle,
      iconClass: 'bg-emerald-50 text-emerald-700',
    },
  ] as const;

  return (
    <main className="min-h-screen bg-canvas px-4 pb-32 pt-6 text-ink sm:px-6 sm:pt-9">
      <div className="mx-auto max-w-6xl space-y-7">

        {/* Dashboard header */}
        <header className="relative isolate overflow-hidden rounded-[26px] bg-cinematic-gradient p-5 text-white shadow-cinematic sm:p-7">
          <div className="pointer-events-none absolute -right-20 -top-24 -z-10 size-80 rounded-full bg-violet/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 -z-10 size-72 rounded-full bg-lime/10 blur-3xl" />

          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-lime backdrop-blur">
                <Sparkles className="size-3.5" />
                {t('eyebrow')}
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
                {t('title')}
              </h1>

              <p className="mt-2 max-w-lg text-sm leading-6 text-white/65">
                {locale === 'sw'
                  ? 'Simamia matangazo yako, angalia maendeleo na fuatilia malipo yako sehemu moja.'
                  : 'Manage your listings, monitor performance and track your payments in one place.'}
              </p>
            </div>

            <Link
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-button-gradient px-6 py-3 text-sm font-extrabold text-brand-button shadow-lime-glow transition hover:-translate-y-0.5 hover:brightness-105"
              href="/sell"
            >
              <Plus className="size-5" />
              {t('createListing')}
            </Link>
          </div>

          <div className="relative mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-[10px] font-bold text-white/55">
            <span className="size-2 rounded-full bg-lime shadow-[0_0_10px_#C7F36B]" />
            CHUOBASKET™
            <span className="text-white/25">/</span>
            {locale === 'sw' ? 'Dashibodi ya muuzaji' : 'Seller workspace'}
          </div>
        </header>

        {/* Brell Card — live subscription membership card */}
        {currentPlan ? (
          <section className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(250px,.75fr)]">
            <BrellCard
              daysRemaining={daysRemaining}
              expiresAt={currentPlan.until}
              planName={currentPlan.planName}
              progress={progress}
              renewLabel={t('renew')}
              startsAt={currentPlan.startsAt}
              swahili={locale === 'sw'}
            />
          ) : (
            <div className="rounded-[26px] border border-divider bg-white px-5 py-10 text-center shadow-card">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <CreditCard className="size-6" />
              </span>
              <p className="mt-4 text-sm font-semibold text-slate-500">{t('noPayments')}</p>
            </div>
          )}
        </section>

        {/* Seller support footer */}
        <section className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-brand-900 to-violet-900 p-4 text-white shadow-cinematic sm:p-5">
          <div className="pointer-events-none absolute -right-10 -top-16 -z-10 size-40 rounded-full bg-violet/30 blur-3xl" />
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-lime"><TrendingUp className="size-5" /></span>
              <div>
                <p className="text-sm font-extrabold">{locale === 'sw' ? 'Endelea kukuza soko lako' : 'Keep growing your marketplace'}</p>
                <p className="mt-1 text-[10px] leading-4 text-white/60">{locale === 'sw' ? 'Ongeza bidhaa mpya na uwafikie wanunuzi zaidi.' : 'Add another item and reach more campus buyers.'}</p>
              </div>
            </div>
            <Link className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-lime px-4 py-2.5 text-[10px] font-black text-brand-950 transition hover:brightness-105" href="/sell"><Plus className="size-4" />{t('createListing')}</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
