import { randomUUID } from 'node:crypto';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { NextResponse } from 'next/server';

import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { getPrivateR2Bucket, getR2Client } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { resolveMessageThread, resolveThreadContext } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxImageBytes = 400 * 1024;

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

  if (!(await enforceUserRateLimit(request, 'chat-image-upload', user.id, 20, 30, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const bucket = getPrivateR2Bucket();
  if (!bucket) return NextResponse.json({ error: 'private_storage_not_configured' }, { status: 503 });

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const contextValue = form?.get('contextConversationId');
  if (!(file instanceof File)) return NextResponse.json({ error: 'invalid_upload' }, { status: 400 });
  if (contextValue !== null && typeof contextValue !== 'string') {
    return NextResponse.json({ error: 'invalid_context' }, { status: 400 });
  }
  const contextConversationId = await resolveThreadContext(thread.id, typeof contextValue === 'string' ? contextValue : null);
  if (!contextConversationId) return NextResponse.json({ error: 'invalid_context' }, { status: 400 });

  if (file.type !== 'image/webp' || file.size < 1 || file.size > maxImageBytes) {
    return NextResponse.json({ error: 'invalid_upload' }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const isWebp = bytes.length >= 12
    && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
    && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!isWebp) return NextResponse.json({ error: 'invalid_image_format' }, { status: 400 });

  const key = `chat/${contextConversationId}/${user.id}/${randomUUID()}.webp`;
  await getR2Client().send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: bytes,
    ContentType: 'image/webp',
    ContentLength: bytes.length,
    CacheControl: 'private, no-store',
  }));

  return NextResponse.json({ objectKey: key, contextConversationId }, {
    status: 201,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}
