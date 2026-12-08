import { DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { serviceImages, serviceListings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getR2Client, r2Bucket } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const { id } = await context.params;
  const service = await db.query.serviceListings.findFirst({
    where: and(eq(serviceListings.id, id), eq(serviceListings.providerId, user.id)),
    columns: { id: true },
  });
  if (!service) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const images = await db.select({ objectKey: serviceImages.objectKey })
    .from(serviceImages).where(eq(serviceImages.serviceListingId, id));
  await db.delete(serviceListings)
    .where(and(eq(serviceListings.id, id), eq(serviceListings.providerId, user.id)));
  const ownedKeys = images.map((item) => item.objectKey).filter((key) => key.startsWith(`services/${user.id}/`) && !key.includes('..'));
  if (r2Bucket && ownedKeys.length) {
    try {
      await getR2Client().send(new DeleteObjectsCommand({ Bucket: r2Bucket, Delete: { Objects: ownedKeys.map((Key) => ({ Key })), Quiet: true } }));
    } catch (error) {
      console.error('Service image cleanup failed.', { serviceId: id, error });
    }
  }
  return NextResponse.json({ ok: true });
}
