import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { messageConversations, messageConversationUserState } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const actionSchema = z.object({
  action: z.enum(['pin', 'unpin', 'archive', 'unarchive', 'mute', 'unmute']),
});

export async function PATCH(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_action' }, { status: 400 });

  const [conversation] = await db
    .select({ id: messageConversations.id })
    .from(messageConversations)
    .where(and(
      eq(messageConversations.id, id),
      or(eq(messageConversations.buyerId, user.id), eq(messageConversations.sellerId, user.id)),
    ))
    .limit(1);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const now = new Date();
  const values = {
    isPinned: parsed.data.action === 'pin',
    isArchived: parsed.data.action === 'archive',
    isMuted: parsed.data.action === 'mute',
    updatedAt: now,
  };
  const update = parsed.data.action.startsWith('pin')
    ? { isPinned: values.isPinned, updatedAt: now }
    : parsed.data.action.startsWith('archive')
      ? { isArchived: values.isArchived, updatedAt: now }
      : { isMuted: values.isMuted, updatedAt: now };

  const [state] = await db
    .insert(messageConversationUserState)
    .values({ conversationId: id, userId: user.id, ...values })
    .onConflictDoUpdate({
      target: [messageConversationUserState.userId, messageConversationUserState.conversationId],
      set: update,
    })
    .returning({
      isPinned: messageConversationUserState.isPinned,
      isArchived: messageConversationUserState.isArchived,
      isMuted: messageConversationUserState.isMuted,
    });

  return NextResponse.json({ state }, { headers: { 'Cache-Control': 'private, no-store' } });
}
