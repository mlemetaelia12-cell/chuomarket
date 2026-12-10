import { randomUUID } from 'node:crypto';
import { CopyObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { and, eq, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { chatMessageReactions, chatMessageUserStates, chatMessages, listings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { getThreadConversationIds, resolveMessageThread, resolveThreadContext } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };
const emojis = new Set(['👍', '❤️', '😂', '😮', '🙏', '🔥', '👏', '😢']);
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('react'), messageId: z.string().uuid(), emoji: z.string().min(1).max(16) }),
  z.object({ action: z.literal('delete_me'), messageId: z.string().uuid() }),
  z.object({ action: z.literal('delete_everyone'), messageId: z.string().uuid() }),
  z.object({ action: z.literal('forward'), messageId: z.string().uuid(), targetThreadId: z.string().uuid() }),
]);

export async function POST(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  if (!(await enforceUserRateLimit(request, 'message-actions', user.id, 60, 120, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const thread = await resolveMessageThread((await context.params).id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const contextIds = await getThreadConversationIds(thread.id);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !contextIds.length) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const input = parsed.data;
  const [message] = await db.select({
    id: chatMessages.id, conversationId: chatMessages.conversationId, senderId: chatMessages.senderId,
    kind: chatMessages.kind, body: chatMessages.body, imageUrl: chatMessages.imageUrl,
    sharedListingId: chatMessages.sharedListingId, audioObjectKey: chatMessages.audioObjectKey,
    audioMimeType: chatMessages.audioMimeType, audioDurationMs: chatMessages.audioDurationMs,
    createdAt: chatMessages.createdAt, deletedAt: chatMessages.deletedAt,
  }).from(chatMessages).where(and(
    eq(chatMessages.id, input.messageId), inArray(chatMessages.conversationId, contextIds),
  )).limit(1);
  if (!message) return NextResponse.json({ error: 'message_not_found' }, { status: 404 });

  if (input.action === 'react') {
    if (!emojis.has(input.emoji) || message.deletedAt) return NextResponse.json({ error: 'invalid_reaction' }, { status: 400 });
    const [existing] = await db.select({ id: chatMessageReactions.id }).from(chatMessageReactions).where(and(
      eq(chatMessageReactions.messageId, message.id), eq(chatMessageReactions.userId, user.id),
      eq(chatMessageReactions.emoji, input.emoji),
    )).limit(1);
    if (existing) {
      await db.delete(chatMessageReactions).where(eq(chatMessageReactions.id, existing.id));
      return NextResponse.json({ reaction: 'removed' });
    }
    await db.insert(chatMessageReactions).values({
      messageId: message.id, userId: user.id, emoji: input.emoji,
    }).onConflictDoNothing();
    return NextResponse.json({ reaction: 'added' }, { status: 201 });
  }
  if (input.action === 'delete_me') {
    await db.insert(chatMessageUserStates).values({
      messageId: message.id, userId: user.id,
    }).onConflictDoNothing();
    return NextResponse.json({ deletedForMe: true });
  }
  if (input.action === 'forward') {
    const target = await resolveMessageThread(input.targetThreadId, user.id);
    const targetContext = target ? await resolveThreadContext(target.id) : null;
    if (!targetContext || message.deletedAt) return NextResponse.json({ error: 'forward_unavailable' }, { status: 409 });
    if (message.kind === 'product') {
      if (!message.sharedListingId) return NextResponse.json({ error: 'forward_unavailable' }, { status: 409 });
      const [listing] = await db.select({ id: listings.id }).from(listings).where(and(
        eq(listings.id, message.sharedListingId), eq(listings.status, 'published'),
      )).limit(1);
      if (!listing) return NextResponse.json({ error: 'forward_unavailable' }, { status: 409 });
      await db.insert(chatMessages).values({ conversationId: targetContext, senderId: user.id, kind: 'product', sharedListingId: listing.id });
    } else if (message.kind === 'text' && message.body) {
      await db.insert(chatMessages).values({ conversationId: targetContext, senderId: user.id, kind: 'text', body: message.body });
    } else if (message.kind === 'image' || message.kind === 'audio') {
      const bucket = getPrivateR2Bucket();
      const sourceKey = message.kind === 'image' ? message.imageUrl : message.audioObjectKey;
      const pattern = message.kind === 'image'
        ? /^chat\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.webp$/i
        : /^chat\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.(webm|ogg|m4a|aac|mp3)$/i;
      const match = sourceKey ? pattern.exec(sourceKey) : null;
      if (!bucket || !sourceKey || !match || match[1].toLowerCase() !== message.conversationId.toLowerCase()
        || match[2].toLowerCase() !== message.senderId.toLowerCase()) {
        return NextResponse.json({ error: 'forward_media_unavailable' }, { status: 409 });
      }
      try {
        const original = await getR2Client().send(new HeadObjectCommand({ Bucket: bucket, Key: sourceKey }));
        if (!original.ContentLength || original.ContentLength > (message.kind === 'image' ? 409600 : 5242880)) {
          return NextResponse.json({ error: 'forward_media_unavailable' }, { status: 409 });
        }
        const extension = sourceKey.split('.').pop()!;
        const targetKey = `chat/${targetContext}/${user.id}/${randomUUID()}.${extension}`;
        await getR2Client().send(new CopyObjectCommand({
          Bucket: bucket, Key: targetKey,
          CopySource: `${bucket}/${sourceKey.split('/').map(encodeURIComponent).join('/')}`,
          MetadataDirective: 'COPY', CacheControl: 'private, no-store',
        }));
        if (message.kind === 'image') await db.insert(chatMessages).values({
          conversationId: targetContext, senderId: user.id, kind: 'image', imageUrl: targetKey,
        });
        else await db.insert(chatMessages).values({
          conversationId: targetContext, senderId: user.id, kind: 'audio',
          audioObjectKey: targetKey, audioMimeType: message.audioMimeType,
          audioDurationMs: message.audioDurationMs, audioSizeBytes: original.ContentLength,
        });
      } catch {
        return NextResponse.json({ error: 'forward_media_failed' }, { status: 503 });
      }
    } else return NextResponse.json({ error: 'forward_unavailable' }, { status: 409 });
    return NextResponse.json({ forwarded: true }, { status: 201 });
  }
  if (message.senderId !== user.id) {
    return NextResponse.json({ error: 'only_sender_can_delete_everyone' }, { status: 403 });
  }
  if (message.deletedAt) return NextResponse.json({ deleted: true });
  if (Date.now() - new Date(message.createdAt).getTime() > 60 * 60 * 1000) {
    return NextResponse.json({ error: 'delete_window_expired' }, { status: 409 });
  }
  await db.update(chatMessages).set({
    kind: 'text', body: null, imageUrl: null, sharedListingId: null,
    audioObjectKey: null, audioMimeType: null, audioDurationMs: null,
    audioSizeBytes: null, audioWaveform: null, deletedAt: new Date(),
  }).where(eq(chatMessages.id, message.id));
  await db.delete(chatMessageReactions).where(eq(chatMessageReactions.messageId, message.id));
  return NextResponse.json({ deletedForEveryone: true });
}
