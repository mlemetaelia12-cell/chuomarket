import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { messageTypingStates, users } from '@/db/schema';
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
  const parsed = z.object({ typing: z.boolean().optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const now = new Date();
  await db.update(users).set({ lastSeenAt: now }).where(eq(users.id, user.id));
  if (parsed.data.typing) {
    const [state] = await db.select({ id: messageTypingStates.id }).from(messageTypingStates).where(and(
      eq(messageTypingStates.threadId, thread.id), eq(messageTypingStates.userId, user.id),
    )).limit(1);
    if (state) {
      await db.update(messageTypingStates).set({
        typingUntil: new Date(now.getTime() + 8000), updatedAt: now,
      }).where(eq(messageTypingStates.id, state.id));
    } else {
      await db.insert(messageTypingStates).values({
        threadId: thread.id, userId: user.id, typingUntil: new Date(now.getTime() + 8000),
      });
    }
  } else if (parsed.data.typing === false) {
    await db.delete(messageTypingStates).where(and(
      eq(messageTypingStates.threadId, thread.id), eq(messageTypingStates.userId, user.id),
    ));
  }
  return NextResponse.json({ ok: true });
}
