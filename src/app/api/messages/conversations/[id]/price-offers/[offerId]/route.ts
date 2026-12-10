import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { appNotifications, chatPriceOffers, messageConversations } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { isMessageThreadMutedForUser } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string; offerId: string }> };

export async function PATCH(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id, offerId } = await context.params;
  const parsed = z.object({ action: z.enum(['accept', 'reject']) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const conversation = await db.query.messageConversations.findFirst({
    where: and(
      eq(messageConversations.id, id),
      or(eq(messageConversations.buyerId, user.id), eq(messageConversations.sellerId, user.id)),
    ),
  });
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const [offer] = await db.select().from(chatPriceOffers).where(and(
    eq(chatPriceOffers.id, offerId),
    eq(chatPriceOffers.conversationId, id),
    eq(chatPriceOffers.recipientId, user.id),
    eq(chatPriceOffers.status, 'pending'),
  )).limit(1);
  if (!offer) return NextResponse.json({ error: 'offer_not_found' }, { status: 404 });

  const status = parsed.data.action === 'accept' ? 'accepted' : 'rejected';
  const [updated] = await db.update(chatPriceOffers)
    .set({ status, respondedAt: new Date() })
    .where(and(
      eq(chatPriceOffers.id, offerId),
      eq(chatPriceOffers.status, 'pending'),
      eq(chatPriceOffers.recipientId, user.id),
    ))
    .returning({ id: chatPriceOffers.id });
  if (!updated) return NextResponse.json({ error: 'offer_already_updated' }, { status: 409 });

  if (!(await isMessageThreadMutedForUser(id, offer.proposerId))) {
    await db.insert(appNotifications).values({
      userId: offer.proposerId,
      kind: 'price_offer_response',
      title: status === 'accepted' ? 'Price agreed' : 'Price offer declined',
      message: status === 'accepted'
        ? 'Your price offer was accepted. Discuss payment and handover in chat.'
        : 'Your price offer was declined.',
      href: `/messages/${id}`,
    });
  }

  return NextResponse.json({ ok: true, status });
}
