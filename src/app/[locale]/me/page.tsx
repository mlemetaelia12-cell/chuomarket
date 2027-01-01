import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, Bell, CreditCard, GraduationCap, MessageCircle, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { universities } from '@/data/universities';

import { getSession } from '@/lib/session';
import { ProfileActions } from '@/components/auth/profile-actions';
import { ProfilePictureForm } from '@/components/auth/profile-picture-form';
import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { WhatsAppProfileForm } from '@/components/auth/whatsapp-profile-form';
import { GrowthPanel } from '@/components/growth/growth-panel';
import { PushNotificationSettings } from '@/components/notifications/push-notification-settings';

import { db } from '@/db';
import { listings, sellerReviews, sellerVerifications, userNotifications, users } from '@/db/schema';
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

    db.select({
      averageRating: sql<number>`coalesce(avg(${sellerReviews.rating}), 0)::float`,
      reviewCount: sql<number>`count(*)::int`,
    }).from(sellerReviews).where(eq(sellerReviews.sellerId, user.id)),

    db.select({
      id: sellerReviews.id,
      rating: sellerReviews.rating,
      comment: sellerReviews.comment,
      createdAt: sellerReviews.createdAt,
      reviewerUsername: users.username,
      listingTitle: listings.title,
    }).from(sellerReviews)
      .innerJoin(users, eq(sellerReviews.reviewerId, users.id))
      .innerJoin(listings, eq(sellerReviews.listingId, listings.id))
      .where(eq(sellerReviews.sellerId, user.id))
      .orderBy(desc(sellerReviews.createdAt))
      .limit(8),
  ]);

  const username = session.user.username ?? user.username;
  const displayName = session.user.name || username;
  const whatsapp = session.user.whatsapp ?? user.whatsapp ?? '';
  const university = universities.find((item) => item.id === user.universityId);

  return (
    <main className="min-h-screen bg-canvas px-4 pb-28 pt-6 text-ink sm:px-6 sm:pt-9">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Profile header */}
        <header className="relative isolate overflow-hidden rounded-[26px] bg-cinematic-gradient p-5 text-white shadow-cinematic sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-violet/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 -z-10 size-56 rounded-full bg-lime/10 blur-3xl" />

          <div className="relative flex flex-wrap items-center gap-5">
            <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/10 text-2xl font-black text-lime shadow-lg sm:size-16">
              {user.profileImageUrl
                ? <Image alt={locale === 'sw' ? 'Picha yako ya profaili' : 'Your profile picture'} className="size-full object-cover" height={64} src={user.profileImageUrl} unoptimized width={64} />
                : username.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-lime">
                {t('profileEyebrow')}
              </p>

              <h1 className="mt-2 break-words text-2xl font-black tracking-tight text-white sm:text-3xl">
                {displayName}
              </h1>

              <p className="mt-1 text-xs font-medium text-white/60">@{username}</p>
            </div>

            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-[10px] font-bold text-white/80">
              <ShieldCheck className="size-4 text-lime" />
              CHUOBASKET™
            </span>
          </div>
        </header>

        <ProfilePictureForm initialImageUrl={user.profileImageUrl ?? null} username={username} />

        {/* Account information */}
        <section className="overflow-hidden rounded-[24px] border border-divider bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-divider bg-slate-50/70 p-4 sm:p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-violet/10 text-violet">
              <UserRound className="size-5" />
            </span>

            <div>
              <h2 className="text-base font-extrabold text-ink">{t('profileEyebrow')}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {locale === 'sw' ? 'Taarifa za akaunti yako' : 'Your account information'}
              </p>
            </div>
          </div>

          <div className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('username')}</p>
              <p className="mt-1 break-all text-xs font-extrabold text-ink">@{username}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('role')}</p>
              <p className="mt-1 text-xs font-extrabold capitalize text-ink">{session.user.role ?? 'user'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{locale === 'sw' ? 'Chuo' : 'University'}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-extrabold text-ink"><GraduationCap className="size-3.5 text-brand-700" />{university?.acronym ?? (locale === 'sw' ? 'Hakijachaguliwa' : 'Not selected')}</p>
              {university && <p className="mt-1 truncate text-[10px] text-slate-500">{university.name}</p>}
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('language')}</p>
              <p className="mt-1 text-xs font-extrabold text-ink">{session.user.language ?? user.language ?? locale}</p>
            </div>
          </div>
        </section>

        <ChangePasswordForm />

        {/* My Seller Trust */}
        <section className="overflow-hidden rounded-[24px] border border-divider bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-divider bg-slate-50/70 p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="size-5" /></span>
              <div>
                <h2 className="text-base font-extrabold text-ink">{locale === 'sw' ? 'Uaminifu wa Muuzaji' : 'My Seller Trust'}</h2>
                <p className="mt-1 text-xs text-slate-500">{locale === 'sw' ? 'Uthibitisho na tathmini ulizopokea' : 'Your verification and received reviews'}</p>
              </div>
            </div>
            <Link className="shrink-0 text-[10px] font-extrabold text-brand-700 hover:underline" href={`/seller/${user.username}`}>{locale === 'sw' ? 'Wasifu wa umma' : 'Public profile'} <ArrowRight className="inline size-3" /></Link>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <div className="rounded-xl border border-divider bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{locale === 'sw' ? 'Hali ya uthibitisho' : 'Verification status'}</p>
              <p className="mt-2 inline-flex items-center gap-2 text-sm font-black capitalize text-ink">
                <span className={`size-2 rounded-full ${verification?.status === 'verified' ? 'bg-emerald-500' : verification?.status === 'pending' ? 'bg-amber-500' : verification?.status === 'rejected' ? 'bg-rose-500' : 'bg-slate-300'}`} />
                {verification?.status === 'verified' ? (locale === 'sw' ? 'Imethibitishwa' : 'Verified') : verification?.status === 'pending' ? (locale === 'sw' ? 'Inasubiri ukaguzi' : 'Pending review') : verification?.status === 'rejected' ? (locale === 'sw' ? 'Imekataliwa' : 'Rejected') : (locale === 'sw' ? 'Bado hujaomba' : 'Not requested')}
              </p>
              {verification && <p className="mt-2 text-[10px] text-slate-500">{locale === 'sw' ? 'Uliomba: ' : 'Submitted: '}{new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(verification.createdAt)}</p>}
              {verification?.reviewedAt && <p className="mt-1 text-[10px] text-slate-500">{locale === 'sw' ? 'Ilipitiwa: ' : 'Reviewed: '}{new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(verification.reviewedAt)}</p>}
              {verification?.reviewerNote && <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-2 text-xs leading-5 text-blue-950"><strong>{locale === 'sw' ? 'Ujumbe wa admin: ' : 'Admin response: '}</strong>{verification.reviewerNote}</p>}
              {!verification && <Link href="/trust" className="mt-3 inline-flex rounded-lg bg-brand-700 px-3 py-2 text-[10px] font-bold text-white">{locale === 'sw' ? 'Omba uthibitisho' : 'Request verification'}</Link>}
            </div>
            <div className="rounded-xl border border-divider bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{locale === 'sw' ? 'Ukadiriaji wako' : 'Your seller rating'}</p>
              <p className="mt-2 text-2xl font-black text-ink">{Number(reviewSummary[0]?.averageRating ?? 0).toFixed(1)} <span className="text-amber-500">★</span></p>
              <p className="text-[10px] text-slate-500">{Number(reviewSummary[0]?.reviewCount ?? 0)} {locale === 'sw' ? 'tathmini zimepokelewa' : 'reviews received'}</p>
            </div>
          </div>
          <div className="border-t border-divider p-4">
            <h3 className="text-xs font-extrabold text-ink">{locale === 'sw' ? 'Tathmini ulizopokea' : 'Reviews you received'}</h3>
            {receivedReviews.length ? <div className="mt-3 space-y-2">{receivedReviews.map((review) => (
              <article className="rounded-xl border border-divider bg-white p-3" key={review.id}>
                <div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-ink">@{review.reviewerUsername}</p><span className="text-xs font-black text-amber-600">{'★'.repeat(review.rating)}<span className="text-slate-200">{'★'.repeat(5-review.rating)}</span></span></div>
                <p className="mt-1 text-[10px] text-slate-400">{review.listingTitle} · {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(review.createdAt)}</p>
                {review.comment && <p className="mt-2 text-xs leading-5 text-slate-600">{review.comment}</p>}
              </article>
            ))}</div> : <p className="mt-3 rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">{locale === 'sw' ? 'Bado hujapokea tathmini za muuzaji.' : 'You have not received any seller reviews yet.'}</p>}
          </div>
        </section>

        <PushNotificationSettings />

        {/* WhatsApp profile */}
        <section className="rounded-[24px] border border-divider bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <MessageCircle className="size-5" />
            </span>

            <div>
              <h2 className="text-base font-extrabold text-ink">{t('whatsapp')}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {locale === 'sw'
                  ? 'Namba inayotumiwa na wanunuzi kuwasiliana nawe'
                  : 'The number buyers use to contact you'}
              </p>
            </div>
          </div>

          <WhatsAppProfileForm initialValue={whatsapp} />
        </section>

        {/* Notifications */}
        {reminders.length > 0 && (
          <section
            aria-label={locale === 'sw' ? 'Vikumbusho' : 'Notifications'}
            className="rounded-[26px] border border-amber-200 bg-amber-50 p-5 sm:p-6"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <Bell className="size-5" />
              </span>

              <div>
                <h2 className="text-base font-extrabold text-amber-950">
                  {locale === 'sw' ? 'Vikumbusho' : 'Notifications'}
                </h2>
                <p className="mt-1 text-xs text-amber-800">
                  {locale === 'sw'
                    ? 'Taarifa zinazohitaji umakini wako'
                    : 'Notifications that may need your attention'}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {reminders.map((reminder) => (
                <p
                  className="rounded-xl border border-amber-200 bg-white p-3 text-sm leading-6 text-amber-950"
                  key={reminder.id}
                >
                  {reminder.message}
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Account growth and Chuo Rewards */}
        <section className="space-y-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-brand-700">{locale === 'sw' ? 'ZAWADI NA MAENDELEO' : 'REWARDS & PROGRESS'}</p>
            <h2 className="mt-1 text-lg font-black text-ink">{locale === 'sw' ? 'Ukuaji wa akaunti' : 'Account growth'}</h2>
          </div>
          <GrowthPanel
            username={user.username}
            points={user.points}
            featuredDaysCredit={user.featuredDaysCredit}
            listingIds={boostable.map((listing) => ({ id: listing.id, title: listing.title }))}
          />
        </section>

        {/* Payment history */}
        <Link
          className="flex items-center justify-between gap-3 rounded-2xl border border-divider bg-white p-4 shadow-sm transition hover:border-violet/40 hover:shadow-card-hover"
          href="/payments/history"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-violet/10 text-violet">
              <CreditCard className="size-5" />
            </span>

            <span>
              <span className="block text-sm font-extrabold text-ink">
                {paymentsT('paymentHistory')}
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                {locale === 'sw'
                  ? 'Angalia malipo na risiti zako'
                  : 'View your payments and receipts'}
              </span>
            </span>
          </span>

          <ArrowRight className="size-5 shrink-0 text-violet" />
        </Link>

        {/* Account actions */}
        <section className="rounded-[26px] border border-divider bg-white p-5 shadow-card sm:p-6">
          <ProfileActions />
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <Trash2 className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-extrabold text-rose-950">{locale === 'sw' ? 'Futa akaunti' : 'Delete account'}</h3>
              <p className="mt-1 text-xs leading-5 text-rose-800">{locale === 'sw' ? 'Futa akaunti yako na maudhui yanayohusiana nayo. Rekodi za oda zinaweza kuhifadhiwa bila utambulisho wako pale sheria inapohitaji.' : 'Delete your account and linked content. Order records may be retained without your account identity where required.'}</p>
            </div>
            <Link href="/delete-account" className="inline-flex min-h-10 shrink-0 items-center rounded-xl bg-rose-700 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-rose-800">{locale === 'sw' ? 'Endelea' : 'Continue'}</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
