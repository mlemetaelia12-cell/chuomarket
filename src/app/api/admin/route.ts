import { and, desc, eq, gte, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { appNotifications, authAccounts, authSessions, authUsers, chatMessages, communityPosts, listings, marketplaceTransactions, orders, plans, pushSubscriptions, reports, users } from '@/db/schema';
import { getAdminActor } from '@/lib/admin';
import { resetTwoFactor } from '@/lib/admin-two-factor';
import { recordAdminAction } from '@/lib/audit';
import { enforceRateLimit } from '@/lib/rate-limit';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('resolve_report'),
    reportId: z.string().uuid(),
    status: z.enum(['reviewing', 'resolved', 'dismissed']),
  }),
  z.object({ action: z.literal('delete_listing'), listingId: z.string().uuid() }),
  z.object({ action: z.literal('delete_community_post'), postId: z.string().uuid() }),
  z.object({ action: z.literal('ban_user'), userId: z.string().uuid() }),
  z.object({ action: z.literal('delete_user'), userId: z.string().uuid(), confirmUsername: z.string().min(3).max(32) }),
  z.object({ action: z.literal('unban_user'), userId: z.string().uuid() }),
  z.object({ action: z.literal('suspend_user'), userId: z.string().uuid(), durationDays: z.number().int().min(1).max(90) }),
  z.object({
    action: z.literal('update_plan'),
    planId: z.string().uuid(),
    priceTsh: z.number().int().min(0).max(100000000),
  }),
  z.object({
    action: z.literal('set_role'),
    userId: z.string().uuid(),
    role: z.enum(['user', 'admin']),
  }),
  z.object({ action: z.literal('reset_two_factor'), userId: z.string().uuid() }),
  z.object({ action: z.literal('temporary_password'), userId: z.string().uuid() }),
]);

export const dynamic = 'force-dynamic';

export async function GET() {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const reportRows = await db
    .select({
      id: reports.id,
      reason: reports.reason,
      details: reports.details,
      status: reports.status,
      createdAt: reports.createdAt,
      listingId: reports.listingId,
      communityPostId: reports.communityPostId,
      reportedUserId: reports.reportedUserId,
      reporter: users.username,
    })
    .from(reports)
    .innerJoin(users, eq(reports.reporterId, users.id))
    .where(or(
      isNotNull(reports.listingId),
      isNotNull(reports.communityPostId),
      and(isNotNull(reports.reportedUserId), isNull(reports.housingListingId), isNull(reports.roommateRequestId), isNull(reports.studyMaterialId), isNull(reports.campusAlertId), isNull(reports.serviceListingId)),
    ))
    .orderBy(desc(reports.createdAt))
    .limit(100);
  const [totalUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  const [activeSellers] = await db.select({ count: sql<number>`count(DISTINCT ${listings.ownerId})::int` })
    .from(listings).where(eq(listings.status, 'published'));
  const [publishedListings] = await db.select({ count: sql<number>`count(*)::int` })
    .from(listings).where(eq(listings.status, 'published'));
  const [openReports] = await db.select({ count: sql<number>`count(*)::int` })
    .from(reports).where(or(eq(reports.status, 'open'), eq(reports.status, 'reviewing')));
  const [weeklyUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(users)
    .where(gte(users.createdAt, sql`now() - interval '7 days'`));
  const [weeklyListings] = await db.select({ count: sql<number>`count(*)::int` }).from(listings)
    .where(and(eq(listings.status, 'published'), gte(listings.createdAt, sql`now() - interval '7 days'`)));
  const [weeklyReports] = await db.select({ count: sql<number>`count(*)::int` }).from(reports)
    .where(gte(reports.createdAt, sql`now() - interval '7 days'`));
  const [weeklyMessages] = await db.select({ count: sql<number>`count(*)::int` }).from(chatMessages)
    .where(gte(chatMessages.createdAt, sql`now() - interval '7 days'`));
  const [pushEnabledUsers] = await db.select({ count: sql<number>`count(DISTINCT ${pushSubscriptions.userId})::int` }).from(pushSubscriptions);
  const [activeTransactions] = await db.select({ count: sql<number>`count(*)::int` }).from(marketplaceTransactions)
    .where(sql`${marketplaceTransactions.status} IN ('agreed', 'meeting_arranged')`);
  const [completedTransactions] = await db.select({ count: sql<number>`count(*)::int` }).from(marketplaceTransactions)
    .where(eq(marketplaceTransactions.status, 'completed'));
  const [weeklyPriceAlerts] = await db.select({ count: sql<number>`count(*)::int` }).from(appNotifications)
    .where(and(eq(appNotifications.kind, 'price_drop'), gte(appNotifications.createdAt, sql`now() - interval '7 days'`)));
  const popularCategories = await db.select({
    category: listings.category,
    count: sql<number>`count(*)::int`,
  }).from(listings).where(eq(listings.status, 'published'))
    .groupBy(listings.category).orderBy(desc(sql`count(*)`)).limit(5);
  const [paymentSummary] = await db.select({
    revenueTsh: sql<number>`coalesce(sum(case when ${orders.status} = 'completed' then ${orders.amountTsh} else 0 end), 0)::int`,
    completedCount: sql<number>`count(*) filter (where ${orders.status} = 'completed')::int`,
    pendingCount: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
    failedCount: sql<number>`count(*) filter (where ${orders.status} = 'failed')::int`,
  }).from(orders);
  const paymentMethods = await db.select({
    method: sql<string>`coalesce(${orders.paymentMethod}, 'Not specified')`,
    count: sql<number>`count(*)::int`,
    revenueTsh: sql<number>`coalesce(sum(case when ${orders.status} = 'completed' then ${orders.amountTsh} else 0 end), 0)::int`,
  }).from(orders).groupBy(orders.paymentMethod).orderBy(desc(sql`count(*)`));

  const analytics = {
    payments: { ...(paymentSummary ?? { revenueTsh: 0, completedCount: 0, pendingCount: 0, failedCount: 0 }), methods: paymentMethods },
    totalUsers: totalUsers?.count ?? 0,
    activeSellers: activeSellers?.count ?? 0,
    publishedListings: publishedListings?.count ?? 0,
    openReports: openReports?.count ?? 0,
    pushEnabledUsers: pushEnabledUsers?.count ?? 0,
    activeTransactions: activeTransactions?.count ?? 0,
    completedTransactions: completedTransactions?.count ?? 0,
    weeklyPriceAlerts: weeklyPriceAlerts?.count ?? 0,
    popularCategories,
    weeklyActivity: {
      users: weeklyUsers?.count ?? 0,
      listings: weeklyListings?.count ?? 0,
      reports: weeklyReports?.count ?? 0,
      messages: weeklyMessages?.count ?? 0,
    },
  };
  if (actor.role !== 'superadmin') {
    const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    const [newUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(users)
      .where(gte(users.createdAt, sql`now() - interval '30 days'`));
    const userRows = await db
      .select({
        id: users.id,
        authUserId: users.authUserId,
        username: users.username,
        role: users.role,
        banned: users.banned,
        banExpires: authUsers.banExpires,
        banReason: authUsers.banReason,
        createdAt: users.createdAt,
      })
      .from(users)
      .leftJoin(authUsers, eq(users.authUserId, authUsers.id))
      .where(eq(users.role, 'user'))
      .orderBy(desc(users.createdAt))
      .limit(100);
    return NextResponse.json(
      {
        reports: reportRows,
        stats: { users: userCount?.count ?? 0, newUsers30Days: newUsers?.count ?? 0, revenueTsh: paymentSummary?.revenueTsh ?? 0 },
        analytics,
        users: userRows,
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  }

  const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  const [newUsers] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(gte(users.createdAt, sql`now() - interval '30 days'`));
  const [revenue] = await db
    .select({ total: sql<number>`coalesce(sum(${orders.amountTsh}), 0)::int` })
    .from(orders)
    .where(eq(orders.status, 'completed'));
  const orderRows = await db
    .select({
      id: orders.id,
      username: users.username,
      type: orders.type,
      amountTsh: orders.amountTsh,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  const planRows = await db
    .select({
      id: plans.id,
      code: plans.code,
      name: plans.name,
      priceTsh: plans.priceTsh,
      durationDays: plans.durationDays,
      active: plans.active,
    })
    .from(plans)
    .orderBy(plans.priceTsh);
  const userRows = await db
    .select({
      id: users.id,
      authUserId: users.authUserId,
      username: users.username,
      role: users.role,
      banned: users.banned,
      banExpires: authUsers.banExpires,
      banReason: authUsers.banReason,
      createdAt: users.createdAt,
    })
    .from(users)
    .leftJoin(authUsers, eq(users.authUserId, authUsers.id))
    .orderBy(desc(users.createdAt))
    .limit(100);
  return NextResponse.json(
    {
      reports: reportRows,
      stats: {
        users: userCount?.count ?? 0,
        newUsers30Days: newUsers?.count ?? 0,
        revenueTsh: paymentSummary?.revenueTsh ?? revenue?.total ?? 0,
      },
      analytics,
      orders: orderRows,
      plans: planRows,
      users: userRows,
    },
    { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
  );
}

export async function POST(request: Request) {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!(await enforceRateLimit(request, 'admin-action', 60, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const data = parsed.data;
  const superOnly = ['update_plan', 'set_role', 'reset_two_factor', 'temporary_password', 'delete_user'].includes(data.action);
  if (superOnly && actor.role !== 'superadmin')
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  await recordAdminAction(actor, data.action, data);

  if (data.action === 'resolve_report') {
    const [row] = await db
      .update(reports)
      .set({ status: data.status, updatedAt: new Date() })
      .where(eq(reports.id, data.reportId))
      .returning({ id: reports.id });
    return row
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (data.action === 'delete_listing') {
    // Hide, never delete. plan_hidden = false stops plan syncing from republishing it,
    // and sellers can only edit or publish drafts.
    const [row] = await db
      .update(listings)
      .set({ status: 'hidden', planHidden: false, updatedAt: new Date() })
      .where(eq(listings.id, data.listingId))
      .returning({ id: listings.id });
    return row
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (data.action === 'delete_community_post') {
    const [row] = await db
      .delete(communityPosts)
      .where(eq(communityPosts.id, data.postId))
      .returning({ id: communityPosts.id });
    return row
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (data.action === 'delete_user') {
    const target = await db.query.users.findFirst({ where: eq(users.id, data.userId) });
    if (
      actor.role !== 'superadmin' ||
      !target ||
      target.role === 'superadmin' ||
      target.authUserId === actor.id ||
      data.confirmUsername !== target.username
    ) {
      return NextResponse.json({ error: 'not_allowed' }, { status: 403 });
    }

    // Soft-delete only: disable both identity layers and hide active listings.
    // Never delete orders, receipts, payment references, or marketplace history.
    await db.update(users)
      .set({ banned: true, updatedAt: new Date() })
      .where(eq(users.id, target.id));

    if (target.authUserId) {
      await db.update(authUsers)
        .set({
          banned: true,
          banReason: 'ACCOUNT_ARCHIVED_BY_SUPERADMIN',
          banExpires: null,
          updatedAt: new Date(),
        })
        .where(eq(authUsers.id, target.authUserId));
    }

    await db.update(listings)
      .set({ status: 'hidden', planHidden: false, updatedAt: new Date() })
      .where(eq(listings.ownerId, target.id));

    return NextResponse.json({ ok: true, archived: true });
  }

  if (data.action === 'ban_user' || data.action === 'unban_user' || data.action === 'suspend_user') {
    const target = await db.query.users.findFirst({ where: eq(users.id, data.userId) });
    if (
      !target ||
      target.role === 'superadmin' ||
      target.authUserId === actor.id ||
      (actor.role !== 'superadmin' && target.role !== 'user')
    ) {
      return NextResponse.json({ error: 'not_allowed' }, { status: 403 });
    }

    if (data.action === 'unban_user' && target.authUserId) {
      const identity = await db.query.authUsers.findFirst({ where: eq(authUsers.id, target.authUserId) });
      if (identity?.banReason === 'ACCOUNT_ARCHIVED_BY_SUPERADMIN') {
        return NextResponse.json({ error: 'account_archived' }, { status: 409 });
      }
    }
    const banned = data.action !== 'unban_user';
    const banExpires = data.action === 'suspend_user'
      ? new Date(Date.now() + data.durationDays * 24 * 60 * 60 * 1000)
      : null;
    const banReason = data.action === 'suspend_user'
      ? `Temporarily suspended for ${data.durationDays} day(s) by Chuobasket administration.`
      : banned ? 'Suspended by Chuobasket administration.' : null;
    await db.update(users).set({ banned, updatedAt: new Date() }).where(eq(users.id, target.id));

    // Keep Better Auth and marketplace ban guards in sync.
    if (target.authUserId) {
      await db
        .update(authUsers)
        .set({ banned, banReason, banExpires, updatedAt: new Date() })
        .where(eq(authUsers.id, target.authUserId));
    }

    return NextResponse.json({ ok: true, banExpires: banExpires?.toISOString() ?? null });
  }
  if (data.action === 'update_plan') {
    const [row] = await db
      .update(plans)
      .set({ priceTsh: data.priceTsh, updatedAt: new Date() })
      .where(eq(plans.id, data.planId))
      .returning({ id: plans.id });
    return row
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (data.action === 'set_role') {
    const target = await db.query.users.findFirst({ where: eq(users.id, data.userId) });
    if (
      !target ||
      target.role === 'superadmin' ||
      target.authUserId === actor.id ||
      !target.authUserId
    )
      return NextResponse.json({ error: 'not_allowed' }, { status: 403 });
    await db
      .update(users)
      .set({ role: data.role, updatedAt: new Date() })
      .where(eq(users.id, target.id));
    await db
      .update(authUsers)
      .set({ role: data.role, updatedAt: new Date() })
      .where(eq(authUsers.id, target.authUserId));
    return NextResponse.json({ ok: true });
  }
  if (data.action === 'temporary_password') {
    // Help for someone locked out. The server picks the password, so an admin cannot
    // choose one; ordinary users only, and every existing sign-in is ended.
    const target = await db.query.users.findFirst({ where: eq(users.id, data.userId) });
    if (!target?.authUserId || target.role !== 'user' || target.banned)
      return NextResponse.json({ error: 'not_allowed' }, { status: 403 });
    const password = randomBytes(9).toString('base64url');
    const [account] = await db
      .update(authAccounts)
      .set({ password: await hashPassword(password), updatedAt: new Date() })
      .where(and(eq(authAccounts.userId, target.authUserId), eq(authAccounts.providerId, 'credential')))
      .returning({ id: authAccounts.id });
    if (!account) return NextResponse.json({ error: 'no_password_account' }, { status: 409 });
    await db.delete(authSessions).where(eq(authSessions.userId, target.authUserId));
    return NextResponse.json({ ok: true, password }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  }
  if (data.action === 'reset_two_factor') {
    // For an admin who lost their phone. Never for yourself or a superadmin.
    const target = await db.query.users.findFirst({ where: eq(users.id, data.userId) });
    if (!target?.authUserId || target.role !== 'admin' || target.authUserId === actor.id)
      return NextResponse.json({ error: 'not_allowed' }, { status: 403 });
    await resetTwoFactor(target.authUserId);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
}
