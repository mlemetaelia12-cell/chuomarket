import { GetObjectCommand } from '@aws-sdk/client-s3';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { z } from 'zod';

import { db } from '@/db';
import { listings, productReels, users } from '@/db/schema';
import { getR2Client, r2Bucket } from '@/lib/r2';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (!r2Bucket) {
    return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });
  }

  const [reel] = await db
    .select({ id: productReels.id, objectKey: productReels.objectKey })
    .from(productReels)
    .innerJoin(listings, eq(productReels.listingId, listings.id))
    .innerJoin(users, eq(productReels.ownerId, users.id))
    .where(and(
      eq(productReels.id, id),
      eq(productReels.status, 'published'),
      eq(listings.status, 'published'),
      eq(users.banned, false),
    ))
    .limit(1);

  if (!reel) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  try {
    const filename = `chuobasket-reel-${reel.id.slice(0, 8)}.mp4`;
    const url = await getSignedUrl(
      getR2Client(),
      new GetObjectCommand({
        Bucket: r2Bucket,
        Key: reel.objectKey,
        ResponseContentType: 'video/mp4',
        ResponseContentDisposition: `attachment; filename="${filename}"`,
      }),
      { expiresIn: 180 },
    );
    return NextResponse.json(
      { downloadUrl: url },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Reel download signing failed.', error);
    return NextResponse.json({ error: 'download_unavailable' }, { status: 503 });
  }
}
