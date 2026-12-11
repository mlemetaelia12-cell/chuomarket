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
const allowedMimeTypes = new Set(['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/mpeg']);

function rangeNotSatisfiable(length: number) {
  return new NextResponse(null, {
    status: 416,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes */${length}`,
      'Cache-Control': 'private, no-store, max-age=0',
    },
  });
}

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
  if (
    !audioKeyPattern.test(message.objectKey)
    || !message.objectKey.startsWith(expectedPrefix)
    || !allowedMimeTypes.has(message.mimeType.toLowerCase())
  ) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const bucket = getPrivateR2Bucket();
  if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });

  try {
    // Read the small, bounded voice-note object once and serve browser byte ranges
    // locally. This keeps Range/206/Content-Range behaviour consistent for HTMLAudio.
    const object = await getR2Client().send(new GetObjectCommand({
      Bucket: bucket,
      Key: message.objectKey,
    }));
    if (!object.Body) {
      return NextResponse.json({ error: 'audio_unavailable' }, { status: 404 });
    }

    const bytes = Buffer.from(await object.Body.transformToByteArray());
    if (bytes.length < 1 || bytes.length > 5 * 1024 * 1024 || bytes.length !== message.sizeBytes) {
      return NextResponse.json({ error: 'audio_unavailable' }, { status: 404 });
    }

    const rangeHeader = request.headers.get('range');
    let responseBytes = bytes;
    let status = 200;
    let contentRange: string | null = null;

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
      if (!match || (!match[1] && !match[2])) return rangeNotSatisfiable(bytes.length);

      let start = 0;
      let end = bytes.length - 1;
      if (!match[1]) {
        const suffixLength = Number(match[2]);
        if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return rangeNotSatisfiable(bytes.length);
        start = Math.max(0, bytes.length - suffixLength);
      } else {
        start = Number(match[1]);
        if (!Number.isSafeInteger(start) || start < 0) return rangeNotSatisfiable(bytes.length);
        if (match[2]) {
          end = Number(match[2]);
          if (!Number.isSafeInteger(end) || end < start) return rangeNotSatisfiable(bytes.length);
        }
      }

      if (start >= bytes.length) return rangeNotSatisfiable(bytes.length);
      end = Math.min(end, bytes.length - 1);
      responseBytes = bytes.subarray(start, end + 1);
      status = 206;
      contentRange = `bytes ${start}-${end}/${bytes.length}`;
    }

    const headers = new Headers({
      'Content-Type': message.mimeType,
      'Content-Length': String(responseBytes.length),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Disposition': 'inline; filename="voice-note"',
      'Accept-Ranges': 'bytes',
      'Content-Encoding': 'identity',
    });
    if (contentRange) headers.set('Content-Range', contentRange);

    return new NextResponse(responseBytes, { status, headers });
  } catch {
    return NextResponse.json({ error: 'audio_unavailable' }, { status: 503 });
  }
}
