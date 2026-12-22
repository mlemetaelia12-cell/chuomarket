import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CreditCard,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { universities } from '@/data/universities';

import { getSession } from '@/lib/session';
import { ProfileActions } from '@/components/auth/profile-actions';
import { ProfilePictureForm } from '@/components/auth/profile-picture-form';
import { WhatsAppProfileForm } from '@/components/auth/whatsapp-profile-form';
import { GrowthPanel } from '@/components/growth/growth-panel';
import { PushNotificationSettings } from '@/components/notifications/push-notification-settings';

import { db } from '@/db';
import {
  listings,
  sellerReviews,
  sellerVerifications,
  userNotifications,
  users,
} from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { Link } from '@/i18n/navigation';

export default async function ProfilePage() {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);

  if (!session) {
    redirect(`/${locale}/login`);
  }

  const [t, paymentsT, user] = await Promise.all([
    getTranslations('Auth'),
    getTranslations('Payments'),
    requireMarketplaceUser(),
  ]);

  if (!user) {
    redirect(`/${locale}/login`);
  }

  const [boostable, reminders, verification, reviewSummary, receivedReviews] = await Promise.all([
    db.query.listings.findMany({
      where: and(eq(listings.ownerId, user.id), eq(listings.status, 'published')),
      columns: {
        id: true,
        title: true,
      },
    }),

    db
      .select({
        id: userNotifications.id,
        message: userNotifications.message,
      })
      .from(userNotifications)
      .where(and(eq(userNotifications.userId, user.id), isNull(userNotifications.readAt)))
      .orderBy(desc(userNotifications.createdAt))
      .limit(5),

    db.query.sellerVerifications.findFirst({ where: eq(sellerVerifications.userId, user.id) }),

    db
      .select({
        averageRating: sql<number>`coalesce(avg(${sellerReviews.rating}), 0)::float`,
        reviewCount: sql<number>`count(*)::int`,
      })
      .from(sellerReviews)
      .where(eq(sellerReviews.sellerId, user.id)),

    db
      .select({
        id: sellerReviews.id,
        rating: sellerReviews.rating,
        comment: sellerReviews.comment,
        createdAt: sellerReviews.createdAt,
        reviewerUsername: users.username,
        listingTitle: listings.title,
      })
      .from(sellerReviews)
      .innerJoin(users, eq(sellerReviews.reviewerId, users.id))
      .innerJoin(listings, eq(sellerReviews.listingId, listings.id))
      .where(eq(sellerReviews.sellerId, user.id))
      .orderBy(desc(sellerReviews.createdAt))
      .limit(8),
  ]);

  const sw = locale === 'sw';
  const username = session.user.username ?? user.username;
  const displayName = session.user.name || username;
  const whatsapp = session.user.whatsapp ?? user.whatsapp ?? '';
  const university = universities.find((item) => item.id === user.universityId);
  const universityLine = university
    ? `${university.acronym} • ${university.name}`
    : sw
      ? 'Chuo hakijachaguliwa'
      : 'No university selected';

  const sectionLinks = [
    { href: '#account', label: sw ? 'Akaunti na Mawasiliano' : 'Account & Contact' },
    { href: '#trust', label: sw ? 'Uaminifu wa Muuzaji' : 'Seller Trust' },
    { href: '#points', label: sw ? 'Pointi na Zawadi' : 'Points & Rewards' },
    { href: '#security', label: sw ? 'Usalama wa Akaunti' : 'Account Security' },
  ];

  return (
    <main className="min-h-screen bg-canvas px-4 pb-28 pt-6 text-ink sm:px-6 sm:pt-9">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 lg:flex-row lg:items-start">
        {/* Sticky sidebar profile card + section navigation */}
        <aside className="shrink-0 space-y-3 lg:sticky lg:top-24 lg:w-[280px]">
          <div className="rounded-2xl border border-divider bg-white p-4 shadow-card">
            <div className="flex items-center gap-3">
              <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-divider bg-brand-100 text-xl font-black text-brand-700">
                {user.profileImageUrl ? (
                  <Image
                    alt={sw ? 'Picha yako ya profaili' : 'Your profile picture'}
                    className="size-full object-cover"
                    height={64}
                    src={user.profileImageUrl}
                    unoptimized
                    width={64}
                  />
                ) : (
                  username.charAt(0).toUpperCase()
                )}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-base font-black tracking-tight text-ink">
                  {displayName}
                </h1>
                <p className="truncate text-xs font-semibold text-ink-muted">@{username}</p>
              </div>
            </div>

            <span className="mt-3 inline-flex items-center rounded-full bg-brand-100 px-2.5 py-1 text-[10px] font-extrabold capitalize text-brand-800">
              {session.user.role ?? 'user'}
            </span>

            <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium leading-4 text-ink-muted">
              <GraduationCap className="mt-0.5 size-3.5 shrink-0 text-brand-700" />
              <span className="min-w-0 break-words">{universityLine}</span>
            </p>

            <Link
              className="mt-4 flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[11px] font-extrabold text-brand-700 transition hover:bg-brand-100"
              href={`/seller/${user.username}`}
            >
              {sw ? 'Wasifu wa umma' : 'Public profile'}
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          <nav
            aria-label={sw ? 'Sehemu za ukurasa' : 'Page sections'}
            className="rounded-2xl border border-divider bg-white p-2 shadow-card"
          >
            <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {sectionLinks.map((item) => (
                <li key={item.href} className="shrink-0 lg:shrink">
                  <a
                    className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-ink-secondary transition hover:bg-brand-50 hover:text-brand-700 lg:whitespace-normal"
                    href={item.href}
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-brand-600"
                    />
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        {/* Main content column */}
        <div className="min-w-0 flex-1 space-y-6">
          {/* Card 1 — Account & Contact Info */}
          <section
            id="account"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-divider bg-white shadow-card"
          >
            <div className="flex items-center gap-3 border-b border-divider px-4 py-4 sm:px-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <UserRound className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-ink">
                  {sw ? 'Akaunti na Mawasiliano' : 'Account & Contact Info'}
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {sw
                    ? 'Taarifa za akaunti yako na njia za kuwasiliana nawe'
                    : 'Your account details and contact channels'}
                </p>
              </div>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              <ProfilePictureForm
                initialImageUrl={user.profileImageUrl ?? null}
                username={username}
              />

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl bg-canvas-subtle p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-subtle">
                    {t('username')}
                  </p>
                  <p className="mt-1 break-all text-xs font-extrabold text-ink">@{username}</p>
                </div>
                <div className="rounded-xl bg-canvas-subtle p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-subtle">
                    {sw ? 'Chuo' : 'University'}
                  </p>
                  <p className="mt-1 text-xs font-extrabold text-ink">
                    {university?.acronym ?? (sw ? 'Hakijachaguliwa' : 'Not selected')}
                  </p>
                  {university && (
                    <p className="mt-0.5 truncate text-[10px] font-medium text-ink-muted">
                      {university.name}
                    </p>
                  )}
                </div>
                <div className="rounded-xl bg-canvas-subtle p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-subtle">
                    {t('language')}
                  </p>
                  <p className="mt-1 text-xs font-extrabold capitalize text-ink">
                    {session.user.language ?? user.language ?? locale}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-divider p-3 sm:p-4">
                <p className="text-xs font-extrabold text-ink">{t('whatsapp')}</p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {sw
                    ? 'Namba inayotumiwa na wanunuzi kuwasiliana nawe'
                    : 'The number buyers use to contact you'}
                </p>
                <WhatsAppProfileForm initialValue={whatsapp} />
              </div>

              <PushNotificationSettings />
            </div>
          </section>

          {/* Card 2 — My Seller Trust & Verification */}
          <section
            id="trust"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-divider bg-white shadow-card"
          >
            <div className="flex items-center gap-3 border-b border-divider px-4 py-4 sm:px-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <ShieldCheck className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-ink">
                  {sw ? 'Uaminifu na Uthibitisho wa Muuzaji' : 'My Seller Trust & Verification'}
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {sw
                    ? 'Uthibitisho na tathmini ulizopokea'
                    : 'Your verification and received reviews'}
                </p>
              </div>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-divider bg-canvas-subtle p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-subtle">
                    {sw ? 'Hali ya uthibitisho' : 'Verification Status'}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-2 text-sm font-black capitalize text-ink">
                    <span
                      className={`size-2 rounded-full ${verification?.status === 'verified' ? 'bg-brand-600' : verification?.status === 'pending' ? 'bg-orange' : verification?.status === 'rejected' ? 'bg-rose-500' : 'bg-ink-subtle'}`}
                    />
                    {verification?.status === 'verified'
                      ? sw
                        ? 'Imethibitishwa'
                        : 'Verified'
                      : verification?.status === 'pending'
                        ? sw
                          ? 'Inasubiri ukaguzi'
                          : 'Pending review'
                        : verification?.status === 'rejected'
                          ? sw
                            ? 'Imekataliwa'
                            : 'Rejected'
                          : sw
                            ? 'Bado hujaomba'
                            : 'Not Requested'}
                  </p>
                  {verification && (
                    <p className="mt-2 text-[10px] text-ink-muted">
                      {sw ? 'Uliomba: ' : 'Submitted: '}
                      {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                        verification.createdAt,
                      )}
                    </p>
                  )}
                  {verification?.reviewedAt && (
                    <p className="mt-1 text-[10px] text-ink-muted">
                      {sw ? 'Ilipitiwa: ' : 'Reviewed: '}
                      {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                        verification.reviewedAt,
                      )}
                    </p>
                  )}
                  {verification?.reviewerNote && (
                    <p className="mt-3 rounded-lg border border-brand-200 bg-brand-50 p-2 text-xs leading-5 text-brand-950">
                      <strong>{sw ? 'Ujumbe wa admin: ' : 'Admin response: '}</strong>
                      {verification.reviewerNote}
                    </p>
                  )}
                  {!verification && (
                    <Link
                      href="/trust"
                      className="mt-3 inline-flex min-h-9 items-center rounded-xl bg-brand-700 px-3 py-2 text-[11px] font-extrabold text-white transition hover:bg-brand-800"
                    >
                      {sw ? 'Omba uthibitisho' : 'Request verification'}
                    </Link>
                  )}
                </div>
                <div className="rounded-xl border border-divider bg-canvas-subtle p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-subtle">
                    {sw ? 'Ukadiriaji wako' : 'Seller Rating'}
                  </p>
                  <p className="mt-2 text-2xl font-black text-ink">
                    {Number(reviewSummary[0]?.averageRating ?? 0).toFixed(1)}{' '}
                    <span className="text-orange">★</span>
                  </p>
                  <p className="text-[10px] font-medium text-ink-muted">
                    {Number(reviewSummary[0]?.reviewCount ?? 0)}{' '}
                    {sw ? 'tathmini zimepokelewa' : 'reviews received'}
                  </p>
                </div>
              </div>

              <div className="border-t border-divider pt-3">
                <h3 className="text-xs font-extrabold text-ink">
                  {sw ? 'Tathmini ulizopokea' : 'Reviews you received'}
                </h3>
                {receivedReviews.length ? (
                  <div className="mt-3 space-y-2">
                    {receivedReviews.map((review) => (
                      <article
                        className="rounded-xl border border-divider bg-white p-3"
                        key={review.id}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-ink">@{review.reviewerUsername}</p>
                          <span className="text-xs font-black text-orange">
                            <span aria-hidden="true">{'★'.repeat(review.rating)}</span>
                            <span className="text-divider-dark">
                              {'★'.repeat(5 - review.rating)}
                            </span>
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-ink-subtle">
                          {review.listingTitle} ·{' '}
                          {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                            review.createdAt,
                          )}
                        </p>
                        {review.comment && (
                          <p className="mt-2 text-xs leading-5 text-ink-secondary">
                            {review.comment}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl border border-dashed border-divider bg-canvas-subtle p-4 text-center text-xs font-medium text-ink-muted">
                    {sw
                      ? 'Bado hujapokea tathmini za muuzaji.'
                      : 'You have not received any seller reviews yet.'}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Unread reminders */}
          {reminders.length > 0 && (
            <section
              aria-label={sw ? 'Vikumbusho' : 'Notifications'}
              className="rounded-2xl border border-orange/30 bg-orange-soft p-4 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-soft text-orange-dark">
                  <Bell className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold text-ink">
                    {sw ? 'Vikumbusho' : 'Notifications'}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {sw
                      ? 'Taarifa zinazohitaji umakini wako'
                      : 'Notifications that may need your attention'}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {reminders.map((reminder) => (
                  <p
                    className="rounded-xl border border-orange/25 bg-white p-3 text-sm leading-6 text-ink"
                    key={reminder.id}
                  >
                    {reminder.message}
                  </p>
                ))}
              </div>
            </section>
          )}

          {/* Card 3 — Points & Referral Rewards */}
          <section
            id="points"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-divider bg-white shadow-card"
          >
            <div className="flex items-center gap-3 border-b border-divider px-4 py-4 sm:px-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <Sparkles className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-ink">
                  {sw ? 'Pointi na Zawadi za Rufaa' : 'Points & Referral Rewards'}
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {sw ? 'Salio lako na jinsi ya kulitumia' : 'Your balance and how to use it'}
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <GrowthPanel
                username={user.username}
                points={user.points}
                featuredDaysCredit={user.featuredDaysCredit}
                listingIds={boostable.map((listing) => ({ id: listing.id, title: listing.title }))}
              />
            </div>
          </section>

          {/* Card 4 — Payment History & Account Actions */}
          <section
            id="security"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-divider bg-white shadow-card"
          >
            <div className="flex items-center gap-3 border-b border-divider px-4 py-4 sm:px-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <CreditCard className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-ink">
                  {sw ? 'Malipo na Usalama wa Akaunti' : 'Payment History & Account Actions'}
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {sw ? 'Risiti zako na udhibiti wa akaunti' : 'Your receipts and account controls'}
                </p>
              </div>
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              <Link
                className="flex items-center justify-between gap-3 rounded-xl border border-divider bg-canvas-subtle p-3 transition hover:border-brand-300 hover:bg-brand-50"
                href="/payments/history"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700">
                    <CreditCard className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-extrabold text-ink">
                      {paymentsT('paymentHistory')}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                      {sw ? 'Angalia malipo na risiti zako' : 'View your payments and receipts'}
                    </span>
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-brand-700" />
              </Link>

              <div className="rounded-xl border border-divider p-3 sm:p-4">
                <p className="text-xs font-extrabold text-ink">
                  {sw ? 'Kutoka kwenye akaunti' : 'Sign out'}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {sw
                    ? 'Maliza kikao chako kwenye kifaa hiki.'
                    : 'End your session on this device.'}
                </p>
                <div className="mt-3">
                  <ProfileActions />
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 sm:flex-row sm:items-center">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <Trash2 className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-extrabold text-rose-950">
                    {sw ? 'Futa akaunti' : 'Delete account'}
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-4 text-rose-800">
                    {sw
                      ? 'Futa akaunti yako na maudhui yanayohusiana nayo.'
                      : 'Delete your account and linked content. Order records may be retained without your identity where required.'}
                  </p>
                </div>
                <Link
                  href="/delete-account"
                  className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-xl bg-rose-700 px-4 py-2 text-[11px] font-extrabold text-white transition hover:bg-rose-800"
                >
                  {sw ? 'Endelea' : 'Continue'}
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
