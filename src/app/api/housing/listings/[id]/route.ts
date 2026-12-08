import { DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { housingImages, housingListings } from '@/db/schema';
import { getR2Client, r2Bucket } from '@/lib/r2';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

const schema = z.object({ status: z.enum(['filled', 'hidden', 'published']) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_status' }, { status: 400 });
  const [updated] = await db.update(housingListings).set({ status: parsed.data.status, updatedAt: new Date() })
    .where(and(eq(housingListings.id, id), eq(housingListings.ownerId, user.id))).returning({ id: housingListings.id });
  return updated ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'not_found' }, { status: 404 });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const { id } = await context.params;
  const listing = await db.query.housingListings.findFirst({
    where: and(eq(housingListings.id, id), eq(housingListings.ownerId, user.id)),
    columns: { id: true },
  });
  if (!listing) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const images = await db.select({ objectKey: housingImages.objectKey })
    .from(housingImages).where(eq(housingImages.housingListingId, id));
  await db.delete(housingListings)
    .where(and(eq(housingListings.id, id), eq(housingListings.ownerId, user.id)));
  const ownedKeys = images.map((item) => item.objectKey).filter((key) => key.startsWith(`housing/${user.id}/`) && !key.includes('..'));
  if (r2Bucket && ownedKeys.length) {
    try {
      await getR2Client().send(new DeleteObjectsCommand({ Bucket: r2Bucket, Delete: { Objects: ownedKeys.map((Key) => ({ Key })), Quiet: true } }));
    } catch (error) {
      console.error('Housing image cleanup failed.', { listingId: id, error });
    }
  }
  return NextResponse.json({ ok: true });
}
