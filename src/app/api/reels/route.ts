import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { and, desc, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { listings, productReelFeedback, productReelLikes, productReelViews, productReelWatchEvents, productReels, universities, userFollows, users } from '@/db/schema';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getR2Client, r2Bucket } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const uploadSchema = z.object({
  listingId: z.string().uuid(),
  objectKey: z.string().min(1).max(500),
  caption: z.string().trim().max(180).default(''),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedReelId = url.searchParams.get('id');
  if (requestedReelId && !z.string().uuid().safeParse(requestedReelId).success) {
    return NextResponse.json({ error: 'invalid_reel_id' }, { status: 400 });
  }
  if (!r2Bucket) {
    return NextResponse.json(
      { error: 'reels_storage_not_configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const viewer = await requireMarketplaceUser();
    const seenIdsPromise = viewer && !requestedReelId
      ? db.select({ reelId: productReelViews.reelId })
          .from(productReelViews)
          .where(eq(productReelViews.userId, viewer.id))
      : Promise.resolve([]);
    const [seenRows, interestRows, watchInterestRows, followingRows, feedbackRows] = await Promise.all([
      seenIdsPromise,
      viewer && !requestedReelId
        ? db.select({ category: listings.category })
            .from(productReelLikes)
            .innerJoin(productReels, eq(productReelLikes.reelId, productReels.id))
            .innerJoin(listings, eq(productReels.listingId, listings.id))
            .where(eq(productReelLikes.userId, viewer.id))
        : Promise.resolve([]),
      viewer && !requestedReelId
        ? db.select({ category: listings.category })
            .from(productReelWatchEvents)
            .innerJoin(productReels, eq(productReelWatchEvents.reelId, productReels.id))
            .innerJoin(listings, eq(productReels.listingId, listings.id))
            .where(and(
              eq(productReelWatchEvents.userId, viewer.id),
              sql`(${productReelWatchEvents.watchDurationMs} >= 5000 OR ${productReelWatchEvents.completion} = true)`,
            ))
        : Promise.resolve([]),
      viewer && !requestedReelId
        ? db.select({ ownerId: userFollows.followingId })
            .from(userFollows)
            .where(eq(userFollows.followerId, viewer.id))
        : Promise.resolve([]),
      viewer && !requestedReelId
        ? db.select({ reelId: productReelFeedback.reelId })
            .from(productReelFeedback)
            .where(eq(productReelFeedback.userId, viewer.id))
        : Promise.resolve([]),
    ]);
    const seenIds = new Set(seenRows.map((row) => row.reelId));
    const likedCategories = new Set([...interestRows, ...watchInterestRows].map((row) => row.category));
    const followedOwners = new Set(followingRows.map((row) => row.ownerId));
    const notInterestedIds = new Set(feedbackRows.map((row) => row.reelId));

    const candidates = await db
      .select({
        id: productReels.id,
        caption: productReels.caption,
        objectKey: productReels.objectKey,
        createdAt: productReels.createdAt,
        ownerId: productReels.ownerId,
        category: listings.category,
        listingId: listings.id,
        listingTitle: listings.title,
        priceTsh: listings.priceTsh,
        sellerUsername: users.username,
        sellerProfileImageUrl: users.profileImageUrl,
        universityName: universities.name,
        likeCount: sql<number>`(SELECT count(*)::int FROM ${productReelLikes} WHERE ${productReelLikes.reelId} = ${productReels.id})`,
        viewCount: sql<number>`(SELECT count(*)::int FROM ${productReelViews} WHERE ${productReelViews.reelId} = ${productReels.id})`,
        watchTimeMs: sql<number>`(SELECT COALESCE(sum(${productReelWatchEvents.watchDurationMs}), 0)::int FROM ${productReelWatchEvents} WHERE ${productReelWatchEvents.reelId} = ${productReels.id})`,
        skipCount: sql<number>`(SELECT count(*)::int FROM ${productReelWatchEvents} WHERE ${productReelWatchEvents.reelId} = ${productReels.id} AND ${productReelWatchEvents.skipped} = true)`,
      })
      .from(productReels)
      .innerJoin(listings, eq(productReels.listingId, listings.id))
      .innerJoin(users, eq(productReels.ownerId, users.id))
      .leftJoin(universities, eq(users.universityId, universities.id))
      .where(and(
        eq(productReels.status, 'published'),
        eq(listings.status, 'published'),
        eq(users.banned, false),
        ...(requestedReelId ? [eq(productReels.id, requestedReelId)] : []),
      ))
      .orderBy(desc(productReels.createdAt))
      .limit(requestedReelId ? 1 : 160);

    // A returning viewer gets unseen videos first. If the viewer has exhausted
    // the catalogue, allow repeats rather than returning an empty feed.
    const eligibleCandidates = requestedReelId ? candidates : candidates.filter((row) => !notInterestedIds.has(row.id));
    const unseen = requestedReelId ? eligibleCandidates : eligibleCandidates.filter((row) => !seenIds.has(row.id));
    const pool = unseen.length ? unseen : eligibleCandidates.length ? eligibleCandidates : candidates;

    const personalizedBoost = (row: typeof pool[number]) => {
      const categoryBoost = likedCategories.has(row.category) ? 1.35 : 1;
      const creatorBoost = followedOwners.has(row.ownerId) ? 1.2 : 1;
      return categoryBoost * creatorBoost;
    };
    const trending = [...pool].sort((a, b) => {
      const scoreA = (Number(a.likeCount) * 4 + Number(a.viewCount) + Number(a.watchTimeMs) / 1000 - Number(a.skipCount) * 2) * personalizedBoost(a);
      const scoreB = (Number(b.likeCount) * 4 + Number(b.viewCount) + Number(b.watchTimeMs) / 1000 - Number(b.skipCount) * 2) * personalizedBoost(b);
      return scoreB - scoreA || b.createdAt.getTime() - a.createdAt.getTime();
    });
    const fresh = [...pool].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const discovery = [...pool].sort(() => Math.random() - 0.5);

    // New-account discovery blend: 40% trending, 35% fresh, 25% exploration.
    // Each viewer gets a different shuffled exploration lane and no duplicate
    // reel IDs in a single response.
    const lanes = [trending, trending, fresh, discovery, trending, fresh, trending, discovery, fresh, trending, fresh, discovery, trending, fresh, trending, discovery, fresh, trending, discovery, fresh];
    const used = new Set<string>();
    const selected: typeof pool = [];
    let cursor = 0;
    while (selected.length < Math.min(20, pool.length) && cursor < lanes.length * 4) {
      const lane = lanes[cursor % lanes.length];
      const offset = Math.floor(cursor / lanes.length);
      const previous = selected[selected.length - 1];
      const row = lane.find((item, index) => index >= offset && !used.has(item.id)
          && (!previous || item.ownerId !== previous.ownerId || item.category !== previous.category))
        ?? lane.find((item) => !used.has(item.id)
          && (!previous || item.ownerId !== previous.ownerId || item.category !== previous.category))
        ?? lane.find((item) => !used.has(item.id));
      cursor += 1;
      if (!row || used.has(row.id)) continue;
      used.add(row.id);
      selected.push(row);
    }
    // Fill any remaining slots if a lane ran out of unique candidates.
    for (const row of discovery) {
      if (selected.length >= Math.min(12, pool.length)) break;
      if (!used.has(row.id)) {
        used.add(row.id);
        selected.push(row);
      }
    }

    const client = getR2Client();
    const reels = await Promise.all(selected.map(async (row) => ({
      id: row.id,
      caption: row.caption,
      createdAt: row.createdAt.toISOString(),
      listingId: row.listingId,
      listingTitle: row.listingTitle,
      priceTsh: row.priceTsh,
      sellerUsername: row.sellerUsername,
      sellerProfileImageUrl: row.sellerProfileImageUrl,
      universityName: row.universityName,
      videoUrl: await getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: r2Bucket, Key: row.objectKey }),
        { expiresIn: 60 * 60 * 6 },
      ),
    })));

    return NextResponse.json(
      { reels, feed: 'personalized-discovery', strategy: viewer ? 'viewer-personalized' : 'new-viewer-mix' },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Reels feed could not be loaded.', error);
    return NextResponse.json(
      { error: 'reels_feed_unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  if (!r2Bucket) {
    return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });
  }

  const parsed = uploadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_reel' }, { status: 400 });
  }

  const prefix = `reels/${user.id}/`;
  if (
    !parsed.data.objectKey.startsWith(prefix) ||
    !parsed.data.objectKey.endsWith('.mp4') ||
    parsed.data.objectKey.includes('..')
  ) {
    return NextResponse.json({ error: 'invalid_video_key' }, { status: 403 });
  }

  const listing = await db.query.listings.findFirst({
    where: and(
      eq(listings.id, parsed.data.listingId),
      eq(listings.ownerId, user.id),
      eq(listings.status, 'published'),
    ),
    columns: { id: true },
  });
  if (!listing) {
    return NextResponse.json({ error: 'published_listing_required' }, { status: 400 });
  }

  try {
    const object = await getR2Client().send(
      new HeadObjectCommand({ Bucket: r2Bucket, Key: parsed.data.objectKey }),
    );

    const contentType = object.ContentType?.split(';')[0].trim().toLowerCase();
    if (
      !object.ContentLength ||
      object.ContentLength > MAX_VIDEO_BYTES ||
      contentType !== 'video/mp4'
    ) {
      await getR2Client().send(
        new DeleteObjectCommand({ Bucket: r2Bucket, Key: parsed.data.objectKey }),
      ).catch(() => undefined);
      return NextResponse.json({ error: 'invalid_video_file' }, { status: 422 });
    }

    // Apply the two-published-videos-per-24-hours quota only after R2 confirms
    // that a real MP4 object was uploaded. Failed sign/PUT attempts do not count.
    if (!(await enforceUserRateLimit(request, 'reel-upload-publish', user.id, 2, 10, 86400))) {
      await getR2Client().send(
        new DeleteObjectCommand({ Bucket: r2Bucket, Key: parsed.data.objectKey }),
      ).catch(() => undefined);
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }

    const [created] = await db
      .insert(productReels)
      .values({
        ownerId: user.id,
        listingId: listing.id,
        objectKey: parsed.data.objectKey,
        caption: parsed.data.caption,
      })
      .returning({ id: productReels.id });

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (error) {
    console.error('Reel upload verification failed.', error);
    await getR2Client().send(
      new DeleteObjectCommand({ Bucket: r2Bucket, Key: parsed.data.objectKey }),
    ).catch(() => undefined);
    return NextResponse.json({ error: 'video_verification_failed' }, { status: 422 });
  }
}
