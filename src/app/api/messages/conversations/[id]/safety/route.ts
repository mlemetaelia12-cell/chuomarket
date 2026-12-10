import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { reports, userBlocks } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { resolveMessageThread } from '@/lib/messaging-threads';

type Context = { params: Promise<{ id: string }> };
export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  const thread = await resolveMessageThread((await context.params).id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const parsed = z.discriminatedUnion('action', [
    z.object({ action: z.literal('block') }),
    z.object({ action: z.literal('unblock') }),
    z.object({ action: z.literal('report'), reason: z.enum(['spam', 'harassment', 'scam', 'inappropriate', 'other']), details: z.string().trim().max(500).optional() }),
  ]).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const counterpartId = thread.participantLowId === user.id ? thread.participantHighId : thread.participantLowId;

  if (parsed.data.action === 'block') {
    await db.insert(userBlocks).values({ blockerId: user.id, blockedUserId: counterpartId }).onConflictDoNothing();
    return NextResponse.json({ blocked: true });
  }
  if (parsed.data.action === 'unblock') {
    await db.delete(userBlocks).where(and(
      eq(userBlocks.blockerId, user.id), eq(userBlocks.blockedUserId, counterpartId),
    ));
    return NextResponse.json({ blocked: false });
  }
  await db.insert(reports).values({
    reporterId: user.id,
    reportedUserId: counterpartId,
    reason: `chat_${parsed.data.reason}`,
    details: parsed.data.details?.trim() || 'Reported from a private conversation.',
  });
  return NextResponse.json({ reported: true }, { status: 201 });
}
