import { PutObjectCommand } from '@aws-sdk/client-s3';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceRateLimit } from '@/lib/rate-limit';
import { r2Bucket, r2PublicUrl, getR2Client } from '@/lib/r2';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await enforceRateLimit(request, 'profile-picture-upload', 5, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  if (!r2Bucket || !r2PublicUrl) {
    return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || file.type !== 'image/webp' || file.size < 16 || file.size > 180 * 1024) {
    return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isWebp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!isWebp) return NextResponse.json({ error: 'invalid_image' }, { status: 400 });

  const key = `avatars/${user.id}/profile.webp`;
  try {
    await getR2Client().send(new PutObjectCommand({
      Bucket: r2Bucket,
      Key: key,
      Body: Buffer.from(bytes),
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=3600, must-revalidate',
    }));
    const profileImageUrl = `${r2PublicUrl}/${key}?v=${Date.now()}`;
    await db.update(users)
      .set({ profileImageUrl, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    return NextResponse.json({ profileImageUrl }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'upload_failed' }, { status: 502 });
  }
}
