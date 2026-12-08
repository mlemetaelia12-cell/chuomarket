import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { communityPosts } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getPrivateR2Bucket, getR2Client, r2Bucket, r2PublicUrl } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

function locateObject(reference: string, ownerId: string): { bucket: string; key: string } | null {
  if (reference.startsWith('r2-private:')) {
    const key = reference.slice('r2-private:'.length);
    const bucket = getPrivateR2Bucket();
    if (!bucket || !key.startsWith(`community/${ownerId}/`) || key.includes('..') || key.includes('\\')) return null;
    return { bucket, key };
  }
  if (!r2Bucket || !r2PublicUrl) return null;
  try {
    const base = new URL(r2PublicUrl);
    const url = new URL(reference);
    const prefix = `${base.pathname.replace(/\/$/, '')}/community/${ownerId}/`;
    if (base.protocol !== 'https:' || url.protocol !== 'https:' || url.origin !== base.origin || url.search || url.hash || !url.pathname.startsWith(prefix)) return null;
    const key = decodeURIComponent(url.pathname.slice(base.pathname.replace(/\/$/, '').length + 1));
    if (!key.startsWith(`community/${ownerId}/`) || key.includes('..') || key.includes('\\')) return null;
    return { bucket: r2Bucket, key };
  } catch {
    return null;
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const { id } = await context.params;
  const post = await db.query.communityPosts.findFirst({
    where: and(eq(communityPosts.id, id), eq(communityPosts.authorId, user.id)),
    columns: { id: true, type: true, fileUrl: true, photoUrl: true },
  });
  if (!post) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (post.type !== 'material' && post.type !== 'lost_found') return NextResponse.json({ error: 'not_deletable' }, { status: 400 });

  const [deleted] = await db.delete(communityPosts)
    .where(and(eq(communityPosts.id, id), eq(communityPosts.authorId, user.id)))
    .returning({ id: communityPosts.id });
  if (!deleted) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  for (const reference of [post.fileUrl, post.photoUrl]) {
    if (!reference) continue;
    const object = locateObject(reference, user.id);
    if (!object) continue;
    try {
      await getR2Client().send(new DeleteObjectCommand({ Bucket: object.bucket, Key: object.key }));
    } catch (error) {
      // The database row is gone; the nightly orphan cleanup can retry storage removal.
      console.error('Community object cleanup failed.', { postId: id, error });
    }
  }

  return NextResponse.json({ ok: true });
}
