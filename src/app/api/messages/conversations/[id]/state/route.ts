import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { messageThreadUserState } from '@/db/schema';
import { resolveMessageThread } from '@/lib/messaging-threads';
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

  const thread = await resolveMessageThread(id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const now = new Date();
  const action = parsed.data.action;
  const values = {
    isPinned: action === 'pin',
    isArchived: action === 'archive',
    isMuted: action === 'mute',
    updatedAt: now,
  };
  const update = action.includes('pin')
    ? { isPinned: values.isPinned, updatedAt: now }
    : action.includes('archive')
      ? { isArchived: values.isArchived, updatedAt: now }
      : { isMuted: values.isMuted, updatedAt: now };

  const [state] = await db
    .insert(messageThreadUserState)
    .values({ threadId: thread.id, userId: user.id, ...values })
    .onConflictDoUpdate({
      target: [messageThreadUserState.userId, messageThreadUserState.threadId],
      set: update,
    })
    .returning({
      isPinned: messageThreadUserState.isPinned,
      isArchived: messageThreadUserState.isArchived,
      isMuted: messageThreadUserState.isMuted,
    });

  return NextResponse.json({ state }, { headers: { 'Cache-Control': 'private, no-store' } });
}
