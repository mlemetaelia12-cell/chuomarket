import { randomUUID } from 'node:crypto';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { NextResponse } from 'next/server';

import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getR2Client, r2Bucket, r2PublicUrl } from '@/lib/r2';

export const runtime = 'nodejs';

const maxImageBytes = 200 * 1024;

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  if (!(await enforceRateLimit(request, 'upload-listing', 10, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  if (!r2Bucket || !r2PublicUrl) {
    return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');

  if (
    !(file instanceof File) ||
    file.type !== 'image/webp' ||
    file.size < 16 ||
    file.size > maxImageBytes
  ) {
    return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isWebp =
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';

  if (!isWebp) {
    return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
  }

  const key = `listings/${user.id}/${randomUUID()}.webp`;

  try {
    await getR2Client().send(
      new PutObjectCommand({
        Bucket: r2Bucket,
        Key: key,
        Body: Buffer.from(bytes),
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return NextResponse.json(
      {
        fileUrl: `${r2PublicUrl}/${key}`,
        key,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    console.error('LISTING_IMAGE_UPLOAD_FAILED:', error);
    return NextResponse.json({ error: 'storage_upload_failed' }, { status: 502 });
  }
}
