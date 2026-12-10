import { and, desc, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { appNotifications, chatPriceOffers, messageConversations, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { isMessageThreadMutedForUser } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };
const input = z.object({ amountTsh: z.number().int().positive().max(1000000000) });

async function participant(id: string, userId: string) {
  return db.query.messageConversations.findFirst({
    where: and(
      eq(messageConversations.id, id),
      or(eq(messageConversations.buyerId, userId), eq(messageConversations.sellerId, userId)),
    ),
  });
}

export async function GET(_request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { id } = await context.params;
  if (!(await participant(id, user.id))) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const rows = await db.select({
    id: chatPriceOffers.id,
    amountTsh: chatPriceOffers.amountTsh,
    status: chatPriceOffers.status,
    proposerId: chatPriceOffers.proposerId,
    recipientId: chatPriceOffers.recipientId,
    proposerUsername: users.username,
    createdAt: chatPriceOffers.createdAt,
    respondedAt: chatPriceOffers.respondedAt,
  })
    .from(chatPriceOffers)
    .innerJoin(users, eq(chatPriceOffers.proposerId, users.id))
    .where(eq(chatPriceOffers.conversationId, id))
    .orderBy(desc(chatPriceOffers.createdAt))
    .limit(20);

  return NextResponse.json({ offers: rows, currentUserId: user.id }, {
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

export async function POST(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  if (!(await enforceUserRateLimit(request, 'chat-price-offer', user.id, 15, 30, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_amount' }, { status: 400 });
  const { id } = await context.params;
  const conversation = await participant(id, user.id);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const pending = await db.query.chatPriceOffers.findFirst({
    where: and(eq(chatPriceOffers.conversationId, id), eq(chatPriceOffers.status, 'pending')),
  });
  if (pending && pending.proposerId === user.id) {
    return NextResponse.json({ error: 'offer_already_pending' }, { status: 409 });
  }
  if (pending && pending.recipientId !== user.id) {
    return NextResponse.json({ error: 'not_allowed' }, { status: 403 });
  }
  if (pending) {
    await db.update(chatPriceOffers)
      .set({ status: 'countered', respondedAt: new Date() })
      .where(and(eq(chatPriceOffers.id, pending.id), eq(chatPriceOffers.status, 'pending')));
  }

  const recipientId = conversation.buyerId === user.id ? conversation.sellerId : conversation.buyerId;
  const [created] = await db.insert(chatPriceOffers).values({
    conversationId: id,
    proposerId: user.id,
    recipientId,
    amountTsh: parsed.data.amountTsh,
    previousOfferId: pending?.id ?? null,
  }).returning({ id: chatPriceOffers.id });

  if (!(await isMessageThreadMutedForUser(id, recipientId))) {
    await db.insert(appNotifications).values({
      userId: recipientId,
      kind: 'price_offer',
      title: 'New price offer',
      message: `@${user.username} proposed TSh ${parsed.data.amountTsh.toLocaleString('en-TZ')} in your chat.`,
      href: `/messages/${id}`,
    });
  }

  return NextResponse.json({ id: created.id }, { status: 201 });
}
