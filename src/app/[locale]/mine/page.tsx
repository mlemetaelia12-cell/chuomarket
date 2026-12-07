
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
            <div className="relative isolate min-w-0 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#111A3D] via-[#39276F] to-[#96376F] p-5 text-white shadow-[0_22px_65px_rgba(55,35,100,.25)] sm:p-7">
              <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-pink-400/25 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full bg-amber-300/20 blur-3xl" />
              <div className="pointer-events-none absolute right-20 top-1/3 size-28 rounded-full border border-white/10" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black tracking-[0.25em] text-amber-200">BRELL CARD</p>
                  <p className="mt-1 text-[9px] font-bold tracking-[0.18em] text-white/55">CHUOBASKET MEMBERSHIP</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/25 bg-emerald-300/15 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-100">
                  <span className="size-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,.9)]" />
                  {locale === 'sw' ? 'Inatumika' : 'Active'}
                </span>
              </div>

              <div className="relative mt-6 flex items-center gap-3">
                <div aria-hidden="true" className="grid h-9 w-12 grid-cols-2 overflow-hidden rounded-lg border border-amber-100/50 bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 p-1 shadow-inner">
                  <span className="border-r border-b border-amber-900/25" />
                  <span className="border-b border-amber-900/25" />
                  <span className="border-r border-amber-900/25" />
                  <span />
                </div>
                <CreditCard className="size-5 text-white/65" strokeWidth={1.5} />
                <span className="ml-auto text-[9px] font-bold tracking-[0.18em] text-white/45">BRELL • MEMBER PASS</span>
              </div>

              <div className="relative mt-5">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">
                  {locale === 'sw' ? 'KIFURUSHI CHAKO' : 'YOUR SUBSCRIPTION PACKAGE'}
                </p>
                <h2 className="mt-1.5 break-words text-2xl font-black tracking-tight sm:text-3xl">{currentPlan.planName}</h2>
              </div>

              <div className="relative mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/15 pt-4 sm:grid-cols-3">
                <div className="min-w-0">
                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{locale === 'sw' ? 'IMEANZA' : 'STARTED'}</p>
                  <p className="mt-1 truncate text-xs font-bold text-white/90">{currentPlan.startsAt.toLocaleDateString(locale)}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{locale === 'sw' ? 'INAISHA' : 'EXPIRES'}</p>
                  <p className="mt-1 truncate text-xs font-bold text-white/90">{currentPlan.until.toLocaleDateString(locale)}</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">{locale === 'sw' ? 'SIKU ZILIZOBAKI' : 'DAYS LEFT'}</p>
                  <p className="mt-1 text-lg font-black leading-none text-amber-200 tabular-nums">{daysRemaining}</p>
                </div>
              </div>

              <div className="relative mt-5">
                <div className="h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-pink-300 transition-all" style={{ width: `${progress}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-[9px] font-semibold text-white/60">
                  <span>{locale === 'sw' ? 'Muda uliobaki' : 'Remaining validity'}</span>
                  <span className="text-amber-100">{progress}%</span>
                </div>
              </div>
              <div className="relative mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-[9px] font-black tracking-[0.22em] text-white/70">BRELL CARD</span>
                <span className="text-[9px] font-semibold tracking-wider text-white/40">CHUOBASKET™</span>
              </div>
            </div>

            <aside className="flex min-w-0 flex-col justify-between rounded-[26px] border border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-pink-50 p-4 shadow-sm sm:p-5">
              <div>
                <span className="flex size-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                  <CalendarDays className="size-5" />
                </span>
                <p className="mt-4 text-[9px] font-black uppercase tracking-[0.18em] text-amber-800">
                  {locale === 'sw' ? 'UHALALI WA KIFURUSHI' : 'PACKAGE VALIDITY'}
                </p>
                <p className="mt-1 text-3xl font-black tracking-tight text-slate-900 tabular-nums">{daysRemaining}</p>
                <p className="text-xs font-semibold text-slate-500">{locale === 'sw' ? 'siku zimebaki' : 'days remaining'}</p>
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  {locale === 'sw' ? 'Brell Card yako itaendelea kufanya kazi hadi tarehe ya mwisho iliyoandikwa kwenye kadi.' : 'Your Brell Card stays active until the expiry date shown on the card.'}
                </p>
              </div>
              <Link className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-pink-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-pink-500/15 transition hover:-translate-y-0.5" href="/plans">
                {t('renew')}<ArrowRight className="size-4" />
              </Link>
            </aside>
          </section>
        ) : (
          <section className="relative isolate overflow-hidden rounded-[24px] bg-brand-950 p-5 text-white shadow-cinematic sm:p-6">
            <div className="pointer-events-none absolute -right-12 -top-16 -z-10 size-56 rounded-full bg-violet/35 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-56 rounded-full bg-lime/15 blur-3xl" />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-lime"><Sparkles className="size-5" /></span>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-lime">{locale === 'sw' ? 'ANZA KUUZA' : 'READY TO GROW'}</p>
                  <h2 className="mt-1 text-lg font-black">{t('noActivePlan')}</h2>
                  <p className="mt-1 max-w-lg text-xs leading-5 text-white/65">{locale === 'sw' ? 'Huna kifurushi kinachoendelea. Chagua mpango unaokufaa ili uchapishe matangazo na kukuza biashara yako.' : 'You do not have an active plan yet. Explore seller plans to publish listings and grow your store.'}</p>
                </div>
              </div>
              <Link className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-lime px-5 py-2.5 text-xs font-black text-brand-950 transition hover:-translate-y-0.5 hover:brightness-105" href="/plans">{locale === 'sw' ? 'Angalia vifurushi' : 'Explore plans'}<ArrowRight className="size-4" /></Link>
            </div>
            <p className="relative mt-4 border-t border-white/10 pt-3 text-[10px] text-white/45">{locale === 'sw' ? 'Unaweza kuanza kuandaa tangazo lako kabla ya kuchagua mpango.' : 'You can prepare a draft listing before selecting a plan.'}</p>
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
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6 sm:gap-3">
          {statCards.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                className="rounded-2xl border border-divider bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card-hover sm:p-4"
                key={stat.key}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold leading-4 text-slate-500">
                    {stat.label}
                  </p>

                  <span className={`flex size-9 items-center justify-center rounded-xl ${stat.iconClass}`}>
                    <Icon className="size-4.5" />
                  </span>
                </div>

                <p className="mt-3 text-2xl font-black tracking-tight text-ink tabular-nums">
                  {stat.value}
                </p>
              </article>
            );
          })}
        </section>

        {/* Seller listings */}
        <section className="space-y-4">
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

        {/* Recent payments */}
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

            <Link
              className="inline-flex items-center gap-1.5 text-xs font-bold text-violet transition hover:gap-2.5"
              href="/payments/history"
            >
              {t('viewAllPayments')}
              <ArrowRight className="size-4" />
            </Link>
          </div>

          {recentPayments.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {recentPayments.map((payment) => (
                <article
                  className="min-w-0 rounded-2xl border border-divider bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card-hover sm:p-4"
                  key={payment.id}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-pink-100 text-violet-800">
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
                  <p className="mt-3 line-clamp-2 min-h-8 text-[11px] font-extrabold leading-4 text-ink sm:text-xs">
                    {payment.planName ?? pt(`orderTypes.${payment.type}`)}
                  </p>
                  <p className="mt-2 truncate text-sm font-black text-ink tabular-nums">
                    <span className="mr-0.5 text-[9px] font-bold text-slate-400">TSh</span>
                    {payment.amountTsh.toLocaleString('en-TZ')}
                  </p>
                  <p className="mt-1 truncate text-[9px] text-slate-400">
                    {payment.createdAt.toLocaleDateString(locale)}
                    {' · '}
                    {payment.receiptNumber ?? payment.id.slice(0, 8).toUpperCase()}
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
