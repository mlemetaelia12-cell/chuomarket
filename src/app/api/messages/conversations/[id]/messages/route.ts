import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { appNotifications, chatMessages, listings, messageConversations } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { sendPushToUser } from '@/lib/web-push';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const schema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), body: z.string().trim().min(1).max(2000) }),
  z.object({ kind: z.literal('image'), objectKey: z.string().min(1).max(512) }),
  z.object({ kind: z.literal('product'), sharedListingId: z.string().uuid() }),
]);

export async function POST(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  if (!(await enforceUserRateLimit(request, 'message-send', user.id, 90, 180, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const { id } = await context.params;
  if (!uuidPattern.test(id)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_message' }, { status: 400 });

  const [conversation] = await db
    .select()
    .from(messageConversations)
    .where(and(
      eq(messageConversations.id, id),
      or(eq(messageConversations.buyerId, user.id), eq(messageConversations.sellerId, user.id)),
    ))
    .limit(1);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const recipientId = conversation.buyerId === user.id ? conversation.sellerId : conversation.buyerId;
  const values: typeof chatMessages.$inferInsert = {
    conversationId: id,
    senderId: user.id,
    kind: parsed.data.kind,
  };

  if (parsed.data.kind === 'text') {
    values.body = parsed.data.body;
  } else if (parsed.data.kind === 'image') {
    const prefix = `chat/${id}/${user.id}/`;
    const filename = parsed.data.objectKey.startsWith(prefix)
      ? parsed.data.objectKey.slice(prefix.length)
      : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i.test(filename)) {
      return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
    }

    const bucket = getPrivateR2Bucket();
    if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });

    try {
      const uploaded = await getR2Client().send(new HeadObjectCommand({
        Bucket: bucket,
        Key: parsed.data.objectKey,
      }));
      if (uploaded.ContentType !== 'image/webp' || !uploaded.ContentLength || uploaded.ContentLength > 400 * 1024) {
        return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: 'image_not_found' }, { status: 400 });
    }

    values.imageUrl = parsed.data.objectKey;
  } else {
    const [shared] = await db.select({ id: listings.id })
      .from(listings)
      .where(and(eq(listings.id, parsed.data.sharedListingId), eq(listings.ownerId, user.id), eq(listings.status, 'published')))
      .limit(1);
    if (!shared) return NextResponse.json({ error: 'shared_product_unavailable' }, { status: 404 });
    values.sharedListingId = shared.id;
  }

  const [created] = await db.insert(chatMessages).values(values).returning({
    id: chatMessages.id,
    kind: chatMessages.kind,
    body: chatMessages.body,
    imageUrl: chatMessages.imageUrl,
    sharedListingId: chatMessages.sharedListingId,
    createdAt: chatMessages.createdAt,
  });
  await db.update(messageConversations).set({ updatedAt: new Date() }).where(eq(messageConversations.id, id));

  const title = parsed.data.kind === 'image'
    ? `${user.username} sent you a photo`
    : parsed.data.kind === 'product'
      ? `${user.username} shared a product`
      : `New message from ${user.username}`;
  const message = parsed.data.kind === 'text'
    ? parsed.data.body.slice(0, 240)
    : parsed.data.kind === 'image' ? 'Sent you a photo.' : 'Shared a product with you.';
  await db.insert(appNotifications).values({
    userId: recipientId,
    kind: 'message',
    title,
    message,
    href: `/messages/${id}`,
  });
  await sendPushToUser(recipientId, {
    title,
    body: message.slice(0, 180),
    url: `/messages/${id}`,
    tag: `message-${created.id}`,
  });

  return NextResponse.json({ message: created }, { status: 201 });
}
