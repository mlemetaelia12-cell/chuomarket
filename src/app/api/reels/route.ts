import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { listings, productReels, universities, users } from '@/db/schema';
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
  const requestedReelId = new URL(request.url).searchParams.get('id');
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
    const rows = await db
      .select({
        id: productReels.id,
        caption: productReels.caption,
        objectKey: productReels.objectKey,
        createdAt: productReels.createdAt,
        listingId: listings.id,
        listingTitle: listings.title,
        priceTsh: listings.priceTsh,
        sellerUsername: users.username,
        sellerProfileImageUrl: users.profileImageUrl,
        universityName: universities.name,
      })
      .from(productReels)
      .innerJoin(listings, eq(productReels.listingId, listings.id))
      .innerJoin(users, eq(productReels.ownerId, users.id))
      .leftJoin(universities, eq(users.universityId, universities.id))
      .where(
        and(
          eq(productReels.status, 'published'),
          eq(listings.status, 'published'),
          eq(users.banned, false),
          ...(requestedReelId ? [eq(productReels.id, requestedReelId)] : []),
        ),
      )
      .orderBy(desc(productReels.createdAt))
      .limit(requestedReelId ? 1 : 12);

    const client = getR2Client();
    const reels = await Promise.all(rows.map(async (row) => ({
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
      { reels },
      { headers: { 'Cache-Control': 'no-store' } },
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
