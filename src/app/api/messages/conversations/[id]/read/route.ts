import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { chatMessages } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { getThreadConversationIds, resolveMessageThread } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const thread = await resolveMessageThread(id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const contextIds = await getThreadConversationIds(thread.id);
  if (contextIds.length === 0) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const now = new Date();
  const updated = await db.update(chatMessages)
    .set({ readAt: now })
    .where(and(
      inArray(chatMessages.conversationId, contextIds),
      ne(chatMessages.senderId, user.id),
      isNull(chatMessages.readAt),
    ))
    .returning({ id: chatMessages.id });

  return NextResponse.json({ readCount: updated.length }, {
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}
