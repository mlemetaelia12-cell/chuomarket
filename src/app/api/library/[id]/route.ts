import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { studyMaterials } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { id } = await context.params;
  const material = await db.query.studyMaterials.findFirst({
    where: and(eq(studyMaterials.id, id), eq(studyMaterials.uploaderId, user.id)),
    columns: { id: true, objectKey: true },
  });
  if (!material) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const [deleted] = await db.delete(studyMaterials)
    .where(and(eq(studyMaterials.id, id), eq(studyMaterials.uploaderId, user.id)))
    .returning({ id: studyMaterials.id });
  if (!deleted) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const bucket = getPrivateR2Bucket();
  if (bucket && material.objectKey.startsWith(`library/${user.id}/`) && !material.objectKey.includes('..')) {
    try {
      await getR2Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: material.objectKey }));
    } catch (error) {
      console.error('Library PDF cleanup failed.', { materialId: id, error });
    }
  }

  return NextResponse.json({ ok: true });
}
