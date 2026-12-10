import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { chatMessages } from '@/db/schema';

import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { resolveMessageThread, resolveThreadContext } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxAudioBytes = 5 * 1024 * 1024;
const allowedTypes = new Map([
  ['audio/webm', 'webm'],
  ['audio/ogg', 'ogg'],
  ['audio/mp4', 'm4a'],
  ['audio/aac', 'aac'],
  ['audio/mpeg', 'mp3'],
]);

function hasValidContainer(bytes: Buffer, mimeType: string) {
  if (mimeType === 'audio/webm') return bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (mimeType === 'audio/ogg') return bytes.length >= 4 && bytes.subarray(0, 4).toString('ascii') === 'OggS';
  if (mimeType === 'audio/mp4') return bytes.length >= 12 && bytes.subarray(4, 8).toString('ascii') === 'ftyp';
  if (mimeType === 'audio/aac') return bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0;
  if (mimeType === 'audio/mpeg') return bytes.length >= 3 && bytes.subarray(0, 3).toString('ascii') === 'ID3';
  return false;
}

export async function POST(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const thread = await resolveMessageThread(id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  if (!(await enforceUserRateLimit(request, 'chat-audio-upload', user.id, 15, 20, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const bucket = getPrivateR2Bucket();
  if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const durationValue = Number(form?.get('durationMs'));
  const contextValue = form?.get('contextConversationId');
  if (!(file instanceof File)) return NextResponse.json({ error: 'invalid_upload' }, { status: 400 });
  if (!Number.isInteger(durationValue) || durationValue < 1 || durationValue > 120000) {
    return NextResponse.json({ error: 'invalid_duration' }, { status: 400 });
  }
  const extension = allowedTypes.get(file.type);
  if (!extension || file.size < 1 || file.size > maxAudioBytes) {
    return NextResponse.json({ error: 'unsupported_audio' }, { status: 400 });
  }
  if (contextValue !== null && typeof contextValue !== 'string') {
    return NextResponse.json({ error: 'invalid_context' }, { status: 400 });
  }
  const contextConversationId = await resolveThreadContext(thread.id, typeof contextValue === 'string' ? contextValue : null);
  if (!contextConversationId) return NextResponse.json({ error: 'invalid_context' }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length !== file.size || !hasValidContainer(bytes, file.type)) {
    return NextResponse.json({ error: 'invalid_audio_format' }, { status: 400 });
  }

  const key = `chat/${contextConversationId}/${user.id}/${randomUUID()}.${extension}`;
  await getR2Client().send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: bytes,
    ContentType: file.type,
    ContentLength: bytes.length,
    CacheControl: 'private, no-store',
  }));

  return NextResponse.json({
    objectKey: key,
    mimeType: file.type,
    durationMs: durationValue,
    sizeBytes: bytes.length,
    contextConversationId,
  }, {
    status: 201,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

export async function DELETE(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const thread = await resolveMessageThread(id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const body = await request.json().catch(() => null) as {
    objectKey?: unknown;
    contextConversationId?: unknown;
  } | null;
  if (typeof body?.objectKey !== 'string' || typeof body.contextConversationId !== 'string') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const validContext = await resolveThreadContext(thread.id, body.contextConversationId);
  if (!validContext) return NextResponse.json({ error: 'invalid_context' }, { status: 400 });

  const prefix = `chat/${validContext}/${user.id}/`;
  const filename = body.objectKey.startsWith(prefix) ? body.objectKey.slice(prefix.length) : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webm|ogg|m4a|aac|mp3)$/i.test(filename)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const [linkedMessage] = await db.select({ id: chatMessages.id })
    .from(chatMessages)
    .where(and(
      eq(chatMessages.audioObjectKey, body.objectKey),
      eq(chatMessages.conversationId, validContext),
    ))
    .limit(1);
  if (linkedMessage) return NextResponse.json({ error: 'audio_already_sent' }, { status: 409 });

  const bucket = getPrivateR2Bucket();
  if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });
  await getR2Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: body.objectKey }));
  return NextResponse.json({ deleted: true }, { headers: { 'Cache-Control': 'private, no-store' } });
}
