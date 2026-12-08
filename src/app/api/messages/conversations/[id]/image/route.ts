import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { chatMessages, messageConversations } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getPrivateR2Bucket, getR2Client, r2Bucket, r2PublicUrl } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const maxImageBytes = 400 * 1024;

export async function GET(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
      return NextResponse.json({ error: 'terms_required' }, { status: 428, headers: { 'Cache-Control': 'no-store' } });
    }

  const { id } = await context.params;
  if (!new RegExp(`^${uuidPattern}$`, 'i').test(id)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const requestedKey = new URL(request.url).searchParams.get('key');
  if (!requestedKey || requestedKey.length > 1200) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const [conversation] = await db
    .select({ id: messageConversations.id })
    .from(messageConversations)
    .where(and(
      eq(messageConversations.id, id),
      or(
        eq(messageConversations.buyerId, user.id),
        eq(messageConversations.sellerId, user.id),
      ),
    ))
    .limit(1);

  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const [message] = await db
    .select({
      id: chatMessages.id,
      senderId: chatMessages.senderId,
    })
    .from(chatMessages)
    .where(and(
      eq(chatMessages.conversationId, id),
      eq(chatMessages.kind, 'image'),
      eq(chatMessages.imageUrl, requestedKey),
    ))
    .limit(1);

  if (!message) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const privateBucket = getPrivateR2Bucket();
  if (!privateBucket) {
    return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });
  }

  const client = getR2Client();
  const privateKeyPattern = new RegExp(
    `^chat/${id}/${message.senderId}/${uuidPattern}\\.webp$`,
    'i',
  );
  let privateKey = requestedKey;

  try {
    if (!privateKeyPattern.test(requestedKey)) {
      // Older chat photos were stored in the public bucket. Migrate each one
      // into private storage the first time an authorized participant opens it.
      if (!r2Bucket || !r2PublicUrl) {
        return NextResponse.json({ error: 'legacy_image_migration_unavailable' }, { status: 503 });
      }

      const legacyUrl = new URL(requestedKey);
      const publicBase = new URL(r2PublicUrl);
      const basePath = publicBase.pathname.replace(/\/$/, '');
      if (legacyUrl.origin !== publicBase.origin || !legacyUrl.pathname.startsWith(`${basePath}/`)) {
        return NextResponse.json({ error: 'not_found' }, { status: 404 });
      }

      const sourceKey = legacyUrl.pathname.slice(basePath.length).replace(/^\/+/, '');
      const legacyMatch = new RegExp(`^chat/(${uuidPattern})/(${uuidPattern})\\.webp$`, 'i').exec(sourceKey);
      if (!legacyMatch || legacyMatch[1].toLowerCase() !== message.senderId.toLowerCase()) {
        return NextResponse.json({ error: 'not_found' }, { status: 404 });
      }

      privateKey = `chat/${id}/${message.senderId}/${legacyMatch[2]}.webp`;
      let privateCopyExists = false;
      try {
        await client.send(new HeadObjectCommand({ Bucket: privateBucket, Key: privateKey }));
        privateCopyExists = true;
      } catch {
        privateCopyExists = false;
      }

      if (!privateCopyExists) {
        const original = await client.send(new GetObjectCommand({ Bucket: r2Bucket, Key: sourceKey }));
        if (!original.Body || original.ContentType !== 'image/webp') {
          return NextResponse.json({ error: 'image_unavailable' }, { status: 404 });
        }

        const bytes = Buffer.from(await original.Body.transformToByteArray());
        if (bytes.length < 1 || bytes.length > maxImageBytes) {
          return NextResponse.json({ error: 'image_unavailable' }, { status: 404 });
        }

        await client.send(new PutObjectCommand({
          Bucket: privateBucket,
          Key: privateKey,
          Body: bytes,
          ContentType: 'image/webp',
          ContentLength: bytes.length,
          CacheControl: 'private, no-store',
        }));
      }

      // Never delete the source while testing on a Preview deployment: the
      // production database may still point to that same public object.
      if (process.env.VERCEL_ENV === 'production') {
        await client.send(new DeleteObjectCommand({ Bucket: r2Bucket, Key: sourceKey }));
      }

      await db.update(chatMessages)
        .set({ imageUrl: privateKey })
        .where(and(
          eq(chatMessages.id, message.id),
          eq(chatMessages.conversationId, id),
        ));
    }

    const object = await client.send(new GetObjectCommand({
      Bucket: privateBucket,
      Key: privateKey,
    }));

    if (!object.Body || object.ContentType !== 'image/webp') {
      return NextResponse.json({ error: 'image_unavailable' }, { status: 404 });
    }

    const bytes = Buffer.from(await object.Body.transformToByteArray());
    if (bytes.length < 1 || bytes.length > maxImageBytes) {
      return NextResponse.json({ error: 'image_unavailable' }, { status: 404 });
    }

    return new NextResponse(bytes, {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(bytes.length),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Disposition': 'inline; filename="chat-image.webp"',
      },
    });
  } catch {
    return NextResponse.json({ error: 'image_unavailable' }, { status: 503 });
  }
}
