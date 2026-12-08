import { GetObjectCommand } from '@aws-sdk/client-s3';
import { eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { studyMaterials } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getAdminActor } from '@/lib/admin';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { verifyPrivatePdf } from '@/features/shared/storage';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'login_required' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
      return NextResponse.json({ error: 'terms_required' }, { status: 428, headers: { 'Cache-Control': 'no-store' } });
    }
  const { id } = await context.params;
  const material = await db.query.studyMaterials.findFirst({
    where: eq(studyMaterials.id, id),
    columns: { id: true, uploaderId: true, objectKey: true, fileName: true, fileSize: true, mimeType: true, moderationStatus: true },
  });
  const preview = new URL(request.url).searchParams.get('preview') === '1';
  const admin = preview ? await getAdminActor() : null;
  const canPreview = material && (
    material.moderationStatus === 'approved' ||
    material.uploaderId === user.id ||
    Boolean(admin)
  );
  if (!material || (preview ? !canPreview : material.moderationStatus !== 'approved')) return NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const bucket = getPrivateR2Bucket();
  if (!bucket || !(await verifyPrivatePdf(material.uploaderId, material.objectKey, material.fileSize))) {
    return NextResponse.json({ error: 'file_unavailable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const range = request.headers.get('range') ?? undefined;
    const object = await getR2Client().send(new GetObjectCommand({ Bucket: bucket, Key: material.objectKey, Range: range }));
    if (!object.Body) return NextResponse.json({ error: 'file_unavailable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    if (!preview) {
      await db.update(studyMaterials)
        .set({ downloadCount: sql`${studyMaterials.downloadCount} + 1`, updatedAt: new Date() })
        .where(eq(studyMaterials.id, id));
    }
    const filename = material.fileName.replace(/[\\"\r\n]/g, '_').slice(0, 120) || 'study-material.pdf';
    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${preview ? 'inline' : 'attachment'}; filename="${filename}"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    if (typeof object.ContentLength === 'number') headers.set('Content-Length', String(object.ContentLength));
    if (object.ContentRange) headers.set('Content-Range', object.ContentRange);
    return new Response(object.Body.transformToWebStream(), { status: object.ContentRange ? 206 : 200, headers });
  } catch (error) {
    console.error('Study material download failed.', { materialId: id, error });
    return NextResponse.json({ error: 'file_unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
