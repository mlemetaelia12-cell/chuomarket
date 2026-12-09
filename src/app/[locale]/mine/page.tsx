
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
  CheckCircle2,
  Clock3,
  CreditCard,
  Eye,
  MessageCircle,
  Package,
  Plus,
  Sparkles,
} from 'lucide-react';

import { db } from '@/db';
import {
  launchOfferCampaigns,
  launchOfferEnrollments,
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

  const [rows, activePlans, openReports, recentPayments, launchOfferRows] =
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

      // Founding 100 allowance and progress for this seller.
      db
        .select({
          slotNumber: launchOfferEnrollments.slotNumber,
          freeListingsUsed: launchOfferEnrollments.freeListingsUsed,
          freeListingsPerUser: launchOfferCampaigns.freeListingsPerUser,
          maxUsers: launchOfferCampaigns.maxUsers,
        })
        .from(launchOfferEnrollments)
        .innerJoin(
          launchOfferCampaigns,
          eq(launchOfferEnrollments.campaignCode, launchOfferCampaigns.code),
        )
        .where(
          and(
            eq(launchOfferEnrollments.userId, user.id),
            eq(launchOfferEnrollments.campaignCode, 'founding-100'),
          ),
        )
        .limit(1),
    ]);

  const currentPlan = activePlans[0];
  const launchOffer = launchOfferRows[0];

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
    <main className="min-h-screen bg-canvas px-3 pb-32 pt-4 text-ink sm:px-5 sm:pt-6">
      <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">

        {/* Dashboard header */}
        <header className="relative isolate overflow-hidden rounded-[22px] bg-cinematic-gradient p-4 text-white shadow-cinematic sm:p-5">
          <div className="pointer-events-none absolute -right-20 -top-24 -z-10 size-80 rounded-full bg-violet/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 -z-10 size-72 rounded-full bg-lime/10 blur-3xl" />

          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-lime backdrop-blur">
                <Sparkles className="size-3.5" />
                {t('eyebrow')}
              </div>

              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
                {t('title')}
              </h1>

              <p className="mt-1.5 max-w-lg text-xs leading-5 text-white/65 sm:text-sm">
                {locale === 'sw'
                  ? 'Simamia matangazo yako, angalia maendeleo na fuatilia malipo yako sehemu moja.'
                  : 'Manage your listings, monitor performance and track your payments in one place.'}
              </p>
            </div>

            <Link
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-button-gradient px-4 py-2 text-xs font-extrabold text-brand-button shadow-lime-glow transition hover:-translate-y-0.5 hover:brightness-105"
              href="/sell"
            >
              <Plus className="size-5" />
              {t('createListing')}
            </Link>
          </div>

          <div className="relative mt-3 flex items-center gap-2 border-t border-white/10 pt-3 text-[9px] font-bold text-white/55">
            <span className="size-2 rounded-full bg-lime shadow-[0_0_10px_#C7F36B]" />
            CHUOBASKET™
            <span className="text-white/25">/</span>
            {locale === 'sw' ? 'Dashibodi ya muuzaji' : 'Seller workspace'}
          </div>
        </header>

        {/* BrellCard is visible to every signed-in user, including free accounts. */}
        <BrellCard
          daysRemaining={currentPlan ? daysRemaining : 0}
          expiresAt={currentPlan?.until ?? now}
          freePlan={!currentPlan}
          planName={currentPlan?.planName ?? 'FREE PLAN'}
          progress={currentPlan ? progress : 0}
          renewLabel={currentPlan ? t('renew') : (locale === 'sw' ? 'Chagua kifurushi' : 'Explore plans')}
          startsAt={currentPlan?.startsAt ?? now}
          swahili={locale === 'sw'}
        />

        {launchOffer && (
          <section className="rounded-[22px] border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-pink-50 p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-800">
                  {locale === 'sw' ? 'OFa YA WANACHAMA 100 WA KWANZA' : 'FOUNDING 100 MEMBER BENEFIT'}
                </p>
                <h2 className="mt-1 text-base font-black text-slate-950">
                  {locale === 'sw' ? 'Haki yako ya bidhaa tano bure' : 'Your five free product listings'}
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  {locale === 'sw'
                    ? `Upo nafasi ya ${launchOffer.slotNumber} kati ya ${launchOffer.maxUsers}. Umetumia ${launchOffer.freeListingsUsed} kati ya ${launchOffer.freeListingsPerUser}; umebakiza ${Math.max(0, launchOffer.freeListingsPerUser - launchOffer.freeListingsUsed)}.`
                    : `You are founding member #${launchOffer.slotNumber} of ${launchOffer.maxUsers}. You have used ${launchOffer.freeListingsUsed} of ${launchOffer.freeListingsPerUser} free listings; ${Math.max(0, launchOffer.freeListingsPerUser - launchOffer.freeListingsUsed)} remain.`}
                </p>
              </div>
              <span className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm font-black tabular-nums text-amber-900">
                {Math.max(0, launchOffer.freeListingsPerUser - launchOffer.freeListingsUsed)} / {launchOffer.freeListingsPerUser}
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-amber-100" aria-hidden="true">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-pink-500"
                style={{ width: `${(launchOffer.freeListingsUsed / launchOffer.freeListingsPerUser) * 100}%` }}
              />
            </div>
            {launchOffer.freeListingsUsed >= launchOffer.freeListingsPerUser && (
              <p className="mt-2 text-[10px] font-semibold text-slate-600">
                {locale === 'sw'
                  ? 'Umetumia haki zote tano za ofa. Unaweza kuendelea kwa kuchagua mpango wa muuzaji.'
                  : 'You have used all five offer listings. Choose a seller plan to publish more.'}
              </p>
            )}
          </section>
        )}

        {/* Ending soon warning */}
        {endingSoon && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <p>{t('planEndingNotice', { days: daysRemaining })}</p>
          </div>
        )}

        {/* Open reports */}
        {openReports.length > 0 && (
          <section className="rounded-[24px] border border-rose-200 bg-rose-50 p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <AlertTriangle className="size-5" />
              </span>

              <p className="text-sm font-extrabold text-rose-800">
                {t('reportedNotice')}
              </p>
            </div>

            <ul className="mt-4 space-y-2">
              {openReports.map((report) => (
                <li
                  className="rounded-xl border border-rose-200/70 bg-white/70 px-4 py-3 text-sm text-rose-800"
                  key={report.id}
                >
                  {report.title}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Listing statistics */}
        <section className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-2.5">
          {statCards.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                className="rounded-xl border border-divider bg-white p-2.5 shadow-sm transition hover:border-brand-200 sm:p-3"
                key={stat.key}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[9px] font-semibold leading-3.5 text-slate-500">
                    {stat.label}
                  </p>

                  <span className={`flex size-7 items-center justify-center rounded-lg ${stat.iconClass}`}>
                    <Icon className="size-3.5" />
                  </span>
                </div>

                <p className="mt-1.5 text-lg font-black tracking-tight text-ink tabular-nums sm:text-xl">
                  {stat.value}
                </p>
              </article>
            );
          })}
        </section>

        {/* Seller listings */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet">
                {locale === 'sw' ? 'SOKO LA CHUO' : 'YOUR MARKETPLACE'}
              </p>

              <h2 className="mt-2 text-xl font-black tracking-tight text-ink sm:text-2xl">
                {t('yourListings')}
              </h2>
            </div>

            <Link
              className="inline-flex items-center gap-1.5 text-xs font-bold text-violet transition hover:gap-2.5"
              href="/payments/history"
            >
              {t('paymentHistory')}
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <ListingStatusTabs items={items} />
        </section>

        {/* Recent payments — compact grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet">
                {locale === 'sw' ? 'SHUGHULI ZA AKAUNTI' : 'ACCOUNT ACTIVITY'}
              </p>
              <h2 className="mt-2 text-xl font-black tracking-tight text-ink sm:text-2xl">
                {t('recentPayments')}
              </h2>
            </div>
            <Link className="inline-flex items-center gap-1.5 text-xs font-bold text-violet transition hover:gap-2.5" href="/payments/history">
              {t('viewAllPayments')}<ArrowRight className="size-4" />
            </Link>
          </div>

          {recentPayments.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {recentPayments.map((payment) => (
                <article className="flex min-w-0 items-center gap-3 rounded-xl border border-divider bg-white p-3 shadow-sm transition hover:border-brand-200 sm:p-3" key={payment.id}>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-100 to-pink-100 text-violet-800">
                      <CreditCard className="size-4" />
                    </span>
                    <span className={`max-w-[70%] truncate rounded-full px-2 py-1 text-[8px] font-extrabold uppercase tracking-wide ${
                      payment.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : payment.status === 'pending'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-rose-50 text-rose-700'
                    }`}>
                      {pt(`status.${payment.status}`)}
                    </span>
                  </div>
                  <p className="min-w-0 flex-1 line-clamp-2 text-[11px] font-extrabold leading-4 text-ink sm:text-xs">
                    {payment.planName ?? pt(`orderTypes.${payment.type}`)}
                  </p>
                  <p className="shrink-0 truncate text-xs font-black text-ink tabular-nums sm:text-sm">
                    <span className="mr-0.5 text-[9px] font-bold text-slate-400">TSh</span>
                    {payment.amountTsh.toLocaleString('en-TZ')}
                  </p>
                  <p className="hidden shrink-0 truncate text-[9px] text-slate-400 sm:block">
                    {payment.createdAt.toLocaleDateString(locale)} · {payment.receiptNumber ?? payment.id.slice(0, 8).toUpperCase()}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[26px] border border-divider bg-white px-5 py-10 text-center shadow-card">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <CreditCard className="size-6" />
              </span>
              <p className="mt-4 text-sm font-semibold text-slate-500">{t('noPayments')}</p>
            </div>
          )}
        </section>


      </div>
    </main>
  );
}
