import { randomUUID } from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import {
  appNotifications,
  productReelComments,
  productReelCommentLikes,
  productReelFavorites,
  productReelFeedback,
  productReelLikes,
  productReels,
  productReelViews,
  productReelWatchEvents,
  userFollows,
  users,
  listings,
} from '@/db/schema';
import { enforceRateLimit, enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('view'), viewId: z.string().uuid().optional() }),
  z.object({ action: z.literal('watch'), sessionId: z.string().uuid(), watchDurationMs: z.number().int().min(0).max(60000), completion: z.boolean(), skipped: z.boolean() }),
  z.object({ action: z.literal('like') }),
  z.object({ action: z.literal('favorite') }),
  z.object({ action: z.literal('not-interested') }),
  z.object({ action: z.literal('follow') }),
  z.object({ action: z.literal('comment'), body: z.string().trim().min(1).max(500), parentCommentId: z.string().uuid().nullable().optional() }),
  z.object({ action: z.literal('comment-like'), commentId: z.string().uuid() }),
]);

const uuidSchema = z.string().uuid();

async function getReelOwner(reelId: string) {
  const [row] = await db
    .select({
      id: productReels.id,
      ownerId: productReels.ownerId,
    })
    .from(productReels)
    .innerJoin(listings, eq(productReels.listingId, listings.id))
    .innerJoin(users, eq(productReels.ownerId, users.id))
    .where(and(
      eq(productReels.id, reelId),
      eq(productReels.status, 'published'),
      eq(listings.status, 'published'),
      eq(users.banned, false),
    ))
    .limit(1);
  return row ?? null;
}

async function readEngagement(reelId: string, ownerId: string, viewerId: string | null, includeComments: boolean) {
  const [counts] = await db
    .select({
      likeCount: sql<number>`(SELECT count(*)::int FROM ${productReelLikes} WHERE ${productReelLikes.reelId} = ${reelId}::uuid)`,
      viewCount: sql<number>`(SELECT count(*)::int FROM ${productReelViews} WHERE ${productReelViews.reelId} = ${reelId}::uuid)`,
      commentCount: sql<number>`(SELECT count(*)::int FROM ${productReelComments} WHERE ${productReelComments.reelId} = ${reelId}::uuid AND ${productReelComments.status} = 'published')`,
      followerCount: sql<number>`(SELECT count(*)::int FROM ${userFollows} WHERE ${userFollows.followingId} = ${ownerId}::uuid)`,
    })
    .from(productReels)
    .where(eq(productReels.id, reelId))
    .limit(1);

  let liked = false;
  let favorited = false;
  let following = false;
  if (viewerId) {
    const [likeRow, favoriteRow, followRow] = await Promise.all([
      db.select({ id: productReelLikes.id }).from(productReelLikes)
        .where(and(eq(productReelLikes.reelId, reelId), eq(productReelLikes.userId, viewerId))).limit(1),
      db.select({ id: productReelFavorites.id }).from(productReelFavorites)
        .where(and(eq(productReelFavorites.reelId, reelId), eq(productReelFavorites.userId, viewerId))).limit(1),
      db.select({ id: userFollows.id }).from(userFollows)
        .where(and(eq(userFollows.followerId, viewerId), eq(userFollows.followingId, ownerId))).limit(1),
    ]);
    liked = likeRow.length > 0;
    favorited = favoriteRow.length > 0;
    following = followRow.length > 0;
  }

  const comments = includeComments
    ? await db
        .select({
          id: productReelComments.id,
          body: productReelComments.body,
          parentCommentId: productReelComments.parentCommentId,
          createdAt: productReelComments.createdAt,
          likeCount: sql<number>`(SELECT count(*)::int FROM ${productReelCommentLikes} WHERE ${productReelCommentLikes.commentId} = ${productReelComments.id})`,
          liked: viewerId
            ? sql<boolean>`EXISTS (SELECT 1 FROM ${productReelCommentLikes} WHERE ${productReelCommentLikes.commentId} = ${productReelComments.id} AND ${productReelCommentLikes.userId} = ${viewerId}::uuid)`
            : sql<boolean>`false`,
          username: users.username,
          profileImageUrl: users.profileImageUrl,
        })
        .from(productReelComments)
        .innerJoin(users, eq(productReelComments.userId, users.id))
        .where(and(
          eq(productReelComments.reelId, reelId),
          eq(productReelComments.status, 'published'),
          eq(users.banned, false),
        ))
        .orderBy(desc(productReelComments.createdAt))
        .limit(30)
    : undefined;

  return {
    likeCount: Number(counts?.likeCount ?? 0),
    viewCount: Number(counts?.viewCount ?? 0),
    commentCount: Number(counts?.commentCount ?? 0),
    followerCount: Number(counts?.followerCount ?? 0),
    liked,
    favorited,
    following,
    ...(comments ? {
      comments: comments.map((comment) => ({
        ...comment,
        createdAt: comment.createdAt.toISOString(),
      })),
    } : {}),
  };
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const reel = await getReelOwner(id);
  if (!reel) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const viewer = await requireMarketplaceUser();
  const url = new URL(request.url);
  const includeComments = url.searchParams.get('comments') === '1';
  const engagement = await readEngagement(id, reel.ownerId, viewer?.id ?? null, includeComments);

  return NextResponse.json(
    engagement,
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const reel = await getReelOwner(id);
  if (!reel) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_action' }, { status: 400 });
  }

  if (parsed.data.action === 'view') {
    if (!(await enforceRateLimit(request, 'reel-view', 120, 60))) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }

    const viewer = await requireMarketplaceUser();
    const viewId = parsed.data.viewId ?? randomUUID();

    // Store one event per actual playback session. This lets a returning viewer
    // add another view without inflating counts from duplicate requests.
    await db.insert(productReelViews).values({
      reelId: id,
      userId: viewer?.id ?? null,
      visitorId: viewer ? null : viewId,
    }).onConflictDoNothing();

    const engagement = await readEngagement(id, reel.ownerId, viewer?.id ?? null, false);
    return NextResponse.json(
      { ...engagement, counted: true },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  }

  if (parsed.data.action === 'watch') {
    if (!(await enforceRateLimit(request, 'reel-watch', 240, 60))) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    const viewer = await requireMarketplaceUser();
    await db.insert(productReelWatchEvents).values({
      sessionId: parsed.data.sessionId,
      reelId: id,
      userId: viewer?.id ?? null,
      watchDurationMs: parsed.data.watchDurationMs,
      completion: parsed.data.completion,
      skipped: parsed.data.skipped,
    }).onConflictDoNothing();
    return NextResponse.json({ recorded: true }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const viewer = await requireMarketplaceUser();
  if (!viewer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(viewer.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  if (parsed.data.action === 'follow' && viewer.id === reel.ownerId) {
    return NextResponse.json({ error: 'cannot_follow_self' }, { status: 400 });
  }

  const rateLimit = parsed.data.action === 'comment'
    ? { userLimit: 15, ipLimit: 45 }
    : parsed.data.action === 'comment-like'
      ? { userLimit: 120, ipLimit: 240 }
      : parsed.data.action === 'follow'
      ? { userLimit: 30, ipLimit: 60 }
      : parsed.data.action === 'not-interested'
        ? { userLimit: 60, ipLimit: 120 }
      : { userLimit: 120, ipLimit: 240 };
  if (!(await enforceUserRateLimit(request, `reel-${parsed.data.action}`, viewer.id, rateLimit.userLimit, rateLimit.ipLimit, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  switch (parsed.data.action) {
    case 'like': {
      const existing = await db.select({ id: productReelLikes.id })
        .from(productReelLikes)
        .where(and(eq(productReelLikes.reelId, id), eq(productReelLikes.userId, viewer.id)))
        .limit(1);
      if (existing.length) {
        await db.delete(productReelLikes).where(eq(productReelLikes.id, existing[0].id));
      } else {
        await db.insert(productReelLikes).values({ reelId: id, userId: viewer.id }).onConflictDoNothing();
      }
      break;
    }
    case 'not-interested': {
      await db.insert(productReelFeedback).values({
        reelId: id,
        userId: viewer.id,
        feedbackType: 'not_interested',
      }).onConflictDoNothing();
      break;
    }
    case 'favorite': {
      const existing = await db.select({ id: productReelFavorites.id })
        .from(productReelFavorites)
        .where(and(eq(productReelFavorites.reelId, id), eq(productReelFavorites.userId, viewer.id)))
        .limit(1);
      if (existing.length) {
        await db.delete(productReelFavorites).where(eq(productReelFavorites.id, existing[0].id));
      } else {
        await db.insert(productReelFavorites).values({ reelId: id, userId: viewer.id }).onConflictDoNothing();
      }
      break;
    }
    case 'follow': {
      const existing = await db.select({ id: userFollows.id })
        .from(userFollows)
        .where(and(eq(userFollows.followerId, viewer.id), eq(userFollows.followingId, reel.ownerId)))
        .limit(1);
      if (existing.length) {
        await db.delete(userFollows).where(eq(userFollows.id, existing[0].id));
      } else {
        await db.insert(userFollows).values({ followerId: viewer.id, followingId: reel.ownerId }).onConflictDoNothing();
        await db.insert(appNotifications).values({
          userId: reel.ownerId,
          kind: 'reel_follow',
          title: 'New follower',
          message: `@${viewer.username} started following you on ChuoBasket.`,
          href: `/seller/${encodeURIComponent(viewer.username)}`,
        }).catch(() => undefined);
      }
      break;
    }
    case 'comment': {
      const parentCommentId = parsed.data.parentCommentId ?? null;
      let parentComment: { id: string; userId: string } | null = null;

      if (parentCommentId) {
        const [parent] = await db
          .select({ id: productReelComments.id, userId: productReelComments.userId })
          .from(productReelComments)
          .innerJoin(users, eq(productReelComments.userId, users.id))
          .where(and(
            eq(productReelComments.id, parentCommentId),
            eq(productReelComments.reelId, id),
            eq(productReelComments.status, 'published'),
            eq(users.banned, false),
          ))
          .limit(1);
        if (!parent) return NextResponse.json({ error: 'comment_not_found' }, { status: 404 });
        parentComment = parent;
      }

      await db.insert(productReelComments).values({
        reelId: id,
        userId: viewer.id,
        parentCommentId,
        body: parsed.data.body,
      });

      const notificationRecipient = parentComment?.userId ?? reel.ownerId;
      const notificationKind = parentComment ? 'reel_comment_reply' : 'reel_comment';
      const notificationTitle = parentComment ? 'New reply to your comment' : 'New comment on your Reel';
      if (notificationRecipient !== viewer.id) {
        await db.insert(appNotifications).values({
          userId: notificationRecipient,
          kind: notificationKind,
          title: notificationTitle,
          message: `@${viewer.username}: ${parsed.data.body.slice(0, 180)}`,
          href: '/reels',
        }).catch(() => undefined);
      }
      break;
    }
    case 'comment-like': {
      const [comment] = await db
        .select({ id: productReelComments.id })
        .from(productReelComments)
        .innerJoin(users, eq(productReelComments.userId, users.id))
        .where(and(
          eq(productReelComments.id, parsed.data.commentId),
          eq(productReelComments.reelId, id),
          eq(productReelComments.status, 'published'),
          eq(users.banned, false),
        ))
        .limit(1);
      if (!comment) return NextResponse.json({ error: 'comment_not_found' }, { status: 404 });

      const [existingLike] = await db
        .select({ id: productReelCommentLikes.id })
        .from(productReelCommentLikes)
        .where(and(
          eq(productReelCommentLikes.commentId, comment.id),
          eq(productReelCommentLikes.userId, viewer.id),
        ))
        .limit(1);

      if (existingLike) {
        await db.delete(productReelCommentLikes).where(eq(productReelCommentLikes.id, existingLike.id));
      } else {
        await db.insert(productReelCommentLikes).values({
          commentId: comment.id,
          userId: viewer.id,
        }).onConflictDoNothing();
      }
      break;
    }
  }

  const includeComments = parsed.data.action === 'comment' || parsed.data.action === 'comment-like';
  const engagement = await readEngagement(id, reel.ownerId, viewer.id, includeComments);
  return NextResponse.json(
    { ...engagement, action: parsed.data.action },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
