import { GetObjectCommand } from '@aws-sdk/client-s3';
import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { chatMessages, messageConversations } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Context = { params: Promise<{ id: string; messageId: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const audioKeyPattern = /^chat\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|m4a|ogg|aac|mp3)$/i;

export async function GET(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id, messageId } = await context.params;
  if (!uuidPattern.test(id) || !uuidPattern.test(messageId)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const [conversation] = await db
    .select({ id: messageConversations.id })
    .from(messageConversations)
    .where(and(
      eq(messageConversations.id, id),
      or(eq(messageConversations.buyerId, user.id), eq(messageConversations.sellerId, user.id)),
    ))
    .limit(1);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const [message] = await db
    .select({
      senderId: chatMessages.senderId,
      objectKey: chatMessages.audioObjectKey,
      mimeType: chatMessages.audioMimeType,
      sizeBytes: chatMessages.audioSizeBytes,
    })
    .from(chatMessages)
    .where(and(
      eq(chatMessages.id, messageId),
      eq(chatMessages.conversationId, id),
      eq(chatMessages.kind, 'audio'),
    ))
    .limit(1);
  if (!message?.objectKey || !message.mimeType || !message.sizeBytes) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const expectedPrefix = `chat/${id}/${message.senderId}/`;
  if (!audioKeyPattern.test(message.objectKey) || !message.objectKey.startsWith(expectedPrefix)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const bucket = getPrivateR2Bucket();
  if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });

  try {
    const range = request.headers.get('range') ?? undefined;
    const object = await getR2Client().send(new GetObjectCommand({
      Bucket: bucket,
      Key: message.objectKey,
      ...(range ? { Range: range } : {}),
    }));
    if (!object.Body || object.ContentType !== message.mimeType) {
      return NextResponse.json({ error: 'audio_unavailable' }, { status: 404 });
    }

    const bytes = Buffer.from(await object.Body.transformToByteArray());
    if (bytes.length < 1 || bytes.length > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'audio_unavailable' }, { status: 404 });
    }

    const headers = new Headers({
      'Content-Type': message.mimeType,
      'Content-Length': String(object.ContentLength ?? bytes.length),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Disposition': 'inline; filename="voice-note"',
      'Accept-Ranges': 'bytes',
    });
    if (object.ContentRange) headers.set('Content-Range', object.ContentRange);

    return new NextResponse(bytes, { status: range ? 206 : 200, headers });
  } catch {
    return NextResponse.json({ error: 'audio_unavailable' }, { status: 503 });
  }
}
