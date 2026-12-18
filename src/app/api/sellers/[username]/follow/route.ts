import { and, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { appNotifications, userFollows, users } from '@/db/schema';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

type Context = { params: Promise<{ username: string }> };

async function findSeller(username: string) {
  return db.query.users.findFirst({
    where: and(eq(users.username, username.toLowerCase()), eq(users.banned, false)),
    columns: { id: true, username: true },
  });
}

export async function GET(_request: Request, context: Context) {
  const { username } = await context.params;
  const seller = await findSeller(username);
  if (!seller) return NextResponse.json({ error: 'seller_not_found' }, { status: 404 });

  const viewer = await requireMarketplaceUser();
  const [countRows, follows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` })
      .from(userFollows)
      .where(eq(userFollows.followingId, seller.id)),
    viewer && viewer.id !== seller.id
      ? db.select({ id: userFollows.id })
          .from(userFollows)
          .where(and(eq(userFollows.followerId, viewer.id), eq(userFollows.followingId, seller.id)))
          .limit(1)
      : Promise.resolve([]),
  ]);

  return NextResponse.json(
    { followerCount: Number(countRows[0]?.count ?? 0), isFollowing: follows.length > 0 },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}

export async function POST(request: Request, context: Context) {
  const { username } = await context.params;
  const seller = await findSeller(username);
  if (!seller) return NextResponse.json({ error: 'seller_not_found' }, { status: 404 });

  const viewer = await requireMarketplaceUser();
  if (!viewer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(viewer.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  if (viewer.id === seller.id) {
    return NextResponse.json({ error: 'cannot_follow_self' }, { status: 400 });
  }
  if (!(await enforceUserRateLimit(request, 'seller-follow', viewer.id, 30, 10, 86400))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const [existing] = await db.select({ id: userFollows.id })
    .from(userFollows)
    .where(and(eq(userFollows.followerId, viewer.id), eq(userFollows.followingId, seller.id)))
    .limit(1);

  let isFollowing = false;
  if (existing) {
    await db.delete(userFollows).where(eq(userFollows.id, existing.id));
  } else {
    await db.insert(userFollows)
      .values({ followerId: viewer.id, followingId: seller.id })
      .onConflictDoNothing();
    isFollowing = true;
    await db.insert(appNotifications).values({
      userId: seller.id,
      kind: 'seller_follow',
      title: 'New follower',
      message: `@${viewer.username} started following you on ChuoBasket.`,
      href: `/seller/${encodeURIComponent(viewer.username)}`,
    }).catch(() => undefined);
  }

  const [countRows] = await db.select({ count: sql<number>`count(*)::int` })
    .from(userFollows)
    .where(eq(userFollows.followingId, seller.id));

  return NextResponse.json(
    { followerCount: Number(countRows?.count ?? 0), isFollowing },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
