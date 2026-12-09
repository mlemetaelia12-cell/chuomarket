import { GetObjectCommand } from '@aws-sdk/client-s3';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { communityPosts } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireMarketplaceUser();

    if (!user) {
      return NextResponse.json(
        { error: 'login_required' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
      return NextResponse.json({ error: 'terms_required' }, { status: 428, headers: { 'Cache-Control': 'no-store' } });
    }

    const { id } = await params;
    const post = await db.query.communityPosts.findFirst({
      where: eq(communityPosts.id, id),
      columns: {
        id: true,
        type: true,
        fileUrl: true,
        authorId: true,
      },
    });

    if (!post || post.type !== 'material' || !post.fileUrl) {
      return NextResponse.json(
        { error: 'not_found' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // All current material records use private R2 object keys.
    // Do not serve legacy public-bucket URLs through this authenticated route.
    if (!post.fileUrl.startsWith('r2-private:')) {
      return NextResponse.json(
        { error: 'file_unavailable' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const bucket = getPrivateR2Bucket();
    if (!bucket) {
      return NextResponse.json(
        { error: 'storage_not_configured' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const key = post.fileUrl.slice('r2-private:'.length);
    if (
      !key.startsWith(`community/${post.authorId}/`) ||
      !key.endsWith('.pdf') ||
      key.includes('..') ||
      key.includes(String.fromCharCode(92))
    ) {
      return NextResponse.json(
        { error: 'file_unavailable' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const preview = new URL(request.url).searchParams.get('preview') === '1';
    const object = await getR2Client().send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        Range: request.headers.get('range') ?? undefined,
      }),
    );

    if (!object.Body) {
      return NextResponse.json(
        { error: 'file_unavailable' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    if (typeof object.ContentLength === 'number' && object.ContentLength > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'file_too_large' },
        { status: 413, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${preview ? 'inline' : 'attachment'}; filename="chuobasket-material-${post.id.slice(0, 8)}.pdf"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Frame-Options': 'SAMEORIGIN',
      'Content-Security-Policy': "frame-ancestors 'self'",
    });
    if (typeof object.ContentLength === 'number') headers.set('Content-Length', String(object.ContentLength));
    if (object.ContentRange) headers.set('Content-Range', object.ContentRange);

    return new Response(object.Body.transformToWebStream(), {
      status: object.ContentRange ? 206 : 200,
      headers,
    });
  } catch (error) {
    console.error('Community material download failed.', { error });
    return NextResponse.json(
      { error: 'file_unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
