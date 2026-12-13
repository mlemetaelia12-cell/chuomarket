import { randomUUID } from 'node:crypto';
import { ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { listings } from '@/db/schema';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getR2Client, r2Bucket } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
// Limit Reels objects to 8 GB in this bucket. Cloudflare's free R2 allowance is account-wide; this prefix limit does not reserve or measure space used by other buckets.
const MAX_REELS_STORAGE_BYTES = 8 * 1024 * 1024 * 1024;
const schema = z.object({
  listingId: z.string().uuid(),
  contentType: z.literal('video/mp4'),
  size: z.number().int().positive().max(MAX_VIDEO_BYTES),
});

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  // Signing is only a preparation attempt; failed uploads must not consume the
  // daily published-video quota. Keep a separate, higher abuse guard here.
  if (!(await enforceUserRateLimit(request, 'reel-upload-sign-attempt', user.id, 20, 80, 86400))) {
    return NextResponse.json({ error: 'upload_attempts_limited' }, { status: 429 });
  }

  if (!r2Bucket) {
    return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_upload' }, { status: 400 });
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
    const client = getR2Client();
    let reelsBytesUsed = 0;
    let continuationToken: string | undefined;

    do {
      const page = await client.send(
        new ListObjectsV2Command({
          Bucket: r2Bucket,
          Prefix: 'reels/',
          MaxKeys: 1000,
          ...(continuationToken ? { ContinuationToken: continuationToken } : {}),
        }),
      );
      reelsBytesUsed += (page.Contents ?? []).reduce(
        (total, object) => total + (object.Size ?? 0),
        0,
      );
      continuationToken = page.NextContinuationToken;
    } while (continuationToken);

    if (reelsBytesUsed + parsed.data.size > MAX_REELS_STORAGE_BYTES) {
      return NextResponse.json(
        { error: 'reels_storage_limit_reached' },
        { status: 413 },
      );
    }

    const objectKey = `reels/${user.id}/${randomUUID()}.mp4`;
    const command = new PutObjectCommand({
      Bucket: r2Bucket,
      Key: objectKey,
      ContentType: 'video/mp4',
    });
    const uploadUrl = await getSignedUrl(client, command, {
      expiresIn: 300,
      signableHeaders: new Set(['content-type']),
    });

    return NextResponse.json(
      { uploadUrl, objectKey, expiresIn: 300, maxBytes: MAX_VIDEO_BYTES },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Reel upload signing failed.', error);
    return NextResponse.json({ error: 'upload_signing_failed' }, { status: 503 });
  }
}
