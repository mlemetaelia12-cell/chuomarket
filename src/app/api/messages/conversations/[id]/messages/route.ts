import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { and, eq, inArray, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import {
  appNotifications,
  chatMessages,
  listings,
  messageThreadUserState,
  messageThreads,
  userBlocks,
} from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { sendPushToUser } from '@/lib/web-push';
import {
  getThreadConversationIds,
  resolveMessageThread,
  resolveThreadContext,
} from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const replyField = {
  replyToMessageId: z.string().uuid().optional(),
  contextConversationId: z.string().uuid().optional(),
};
const audioMimeTypes = new Set(['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/mpeg']);
const audioExtensions = new Set(['webm', 'ogg', 'm4a', 'aac', 'mp3']);
const schema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), body: z.string().trim().min(1).max(2000), ...replyField }),
  z.object({ kind: z.literal('image'), objectKey: z.string().min(1).max(512), ...replyField }),
  z.object({ kind: z.literal('product'), sharedListingId: z.string().uuid(), ...replyField }),
  z.object({
    kind: z.literal('audio'),
    objectKey: z.string().min(1).max(512),
    mimeType: z.string().min(1).max(100),
    durationMs: z.number().int().min(1).max(120000),
    sizeBytes: z.number().int().min(1).max(5 * 1024 * 1024),
    ...replyField,
  }),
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
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_message' }, { status: 400 });

  const thread = await resolveMessageThread(id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const contextIds = await getThreadConversationIds(thread.id);
  if (contextIds.length === 0) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const selectedContextId = await resolveThreadContext(thread.id, parsed.data.contextConversationId);
  if (!selectedContextId) return NextResponse.json({ error: 'invalid_context' }, { status: 400 });

  const recipientId = thread.participantLowId === user.id
    ? thread.participantHighId
    : thread.participantLowId;
  const [activeBlock] = await db.select({ id: userBlocks.id }).from(userBlocks).where(or(
    and(eq(userBlocks.blockerId, user.id), eq(userBlocks.blockedUserId, recipientId)),
    and(eq(userBlocks.blockerId, recipientId), eq(userBlocks.blockedUserId, user.id)),
  )).limit(1);
  if (activeBlock) return NextResponse.json({ error: 'user_blocked' }, { status: 403 });

  const values: typeof chatMessages.$inferInsert = {
    conversationId: selectedContextId,
    senderId: user.id,
    kind: parsed.data.kind,
  };

  if (parsed.data.replyToMessageId) {
    const [replyTarget] = await db
      .select({ id: chatMessages.id })
      .from(chatMessages)
      .where(and(
        eq(chatMessages.id, parsed.data.replyToMessageId),
        inArray(chatMessages.conversationId, contextIds),
      ))
      .limit(1);
    if (!replyTarget) return NextResponse.json({ error: 'reply_target_not_found' }, { status: 404 });
    values.replyToMessageId = replyTarget.id;
  }

  if (parsed.data.kind === 'text') {
    values.body = parsed.data.body;
  } else if (parsed.data.kind === 'image') {
    const prefix = `chat/${selectedContextId}/${user.id}/`;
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
  } else if (parsed.data.kind === 'product') {
    const [shared] = await db.select({ id: listings.id })
      .from(listings)
      .where(and(eq(listings.id, parsed.data.sharedListingId), eq(listings.ownerId, user.id), eq(listings.status, 'published')))
      .limit(1);
    if (!shared) return NextResponse.json({ error: 'shared_product_unavailable' }, { status: 404 });
    values.sharedListingId = shared.id;
  } else {
    const prefix = `chat/${selectedContextId}/${user.id}/`;
    const filename = parsed.data.objectKey.startsWith(prefix)
      ? parsed.data.objectKey.slice(prefix.length)
      : '';
    const extension = filename.split('.').pop()?.toLowerCase() ?? '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webm|ogg|m4a|aac|mp3)$/i.test(filename)
      || !audioExtensions.has(extension)
      || !audioMimeTypes.has(parsed.data.mimeType)) {
      return NextResponse.json({ error: 'invalid_audio' }, { status: 400 });
    }

    const bucket = getPrivateR2Bucket();
    if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });

    try {
      const uploaded = await getR2Client().send(new HeadObjectCommand({
        Bucket: bucket,
        Key: parsed.data.objectKey,
      }));
      if (
        uploaded.ContentType !== parsed.data.mimeType
        || uploaded.ContentLength !== parsed.data.sizeBytes
        || !uploaded.ContentLength
        || uploaded.ContentLength > 5 * 1024 * 1024
      ) {
        return NextResponse.json({ error: 'invalid_audio' }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: 'audio_not_found' }, { status: 400 });
    }

    values.audioObjectKey = parsed.data.objectKey;
    values.audioMimeType = parsed.data.mimeType;
    values.audioDurationMs = parsed.data.durationMs;
    values.audioSizeBytes = parsed.data.sizeBytes;
  }

  const [created] = await db.insert(chatMessages).values(values).returning({
    id: chatMessages.id,
    kind: chatMessages.kind,
    body: chatMessages.body,
    imageUrl: chatMessages.imageUrl,
    sharedListingId: chatMessages.sharedListingId,
    replyToMessageId: chatMessages.replyToMessageId,
    audioMimeType: chatMessages.audioMimeType,
    audioDurationMs: chatMessages.audioDurationMs,
    createdAt: chatMessages.createdAt,
  });

  await db.update(messageThreads)
    .set({ updatedAt: new Date() })
    .where(eq(messageThreads.id, thread.id));

  const [recipientState] = await db
    .select({ isMuted: messageThreadUserState.isMuted })
    .from(messageThreadUserState)
    .where(and(
      eq(messageThreadUserState.threadId, thread.id),
      eq(messageThreadUserState.userId, recipientId),
    ))
    .limit(1);
  const muted = recipientState?.isMuted === true;

  const title = parsed.data.kind === 'image'
    ? `${user.username} sent you a photo`
    : parsed.data.kind === 'product'
      ? `${user.username} shared a product`
      : parsed.data.kind === 'audio'
        ? `${user.username} sent a voice message`
        : `New message from ${user.username}`;
  const notificationMessage = parsed.data.kind === 'text'
    ? parsed.data.body.slice(0, 240)
    : parsed.data.kind === 'image' ? 'Sent you a photo.'
      : parsed.data.kind === 'audio' ? 'Sent you a voice message.'
        : 'Shared a product with you.';

  if (!muted) {
    await db.insert(appNotifications).values({
      userId: recipientId,
      kind: 'message',
      title,
      message: notificationMessage,
      href: `/messages/${thread.id}`,
    });
    await sendPushToUser(recipientId, {
      title,
      body: notificationMessage.slice(0, 180),
      url: `/messages/${thread.id}`,
      tag: `message-${created.id}`,
    });
  }

  return NextResponse.json({ message: created, threadId: thread.id }, { status: 201 });
}
