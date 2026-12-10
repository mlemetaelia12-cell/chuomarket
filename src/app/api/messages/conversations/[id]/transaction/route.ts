import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { appNotifications, listings, marketplaceTransactions, messageConversations } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { sendPushToUser } from '@/lib/web-push';
import { isMessageThreadMutedForUser } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('set_meeting'),
    meetingPlace: z.string().trim().min(3).max(180),
    meetingAt: z.string().datetime().nullable().optional(),
  }),
  z.object({ action: z.literal('confirm_complete') }),
]);

async function getConversation(id: string, userId: string) {
  const [conversation] = await db.select({
    id: messageConversations.id,
    listingId: messageConversations.listingId,
    buyerId: messageConversations.buyerId,
    sellerId: messageConversations.sellerId,
  }).from(messageConversations).where(and(
    eq(messageConversations.id, id),
    or(eq(messageConversations.buyerId, userId), eq(messageConversations.sellerId, userId)),
  )).limit(1);
  return conversation;
}

export async function GET(_request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const conversation = await getConversation(id, user.id);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const [transaction] = await db.select().from(marketplaceTransactions)
    .where(eq(marketplaceTransactions.conversationId, id)).limit(1);
  return NextResponse.json({ transaction: transaction ?? null }, {
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}

export async function POST(_request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const conversation = await getConversation(id, user.id);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!conversation.listingId) return NextResponse.json({ error: 'wanted_request_not_supported' }, { status: 409 });

  const [listing] = await db.select({ id: listings.id, ownerId: listings.ownerId, status: listings.status })
    .from(listings).where(eq(listings.id, conversation.listingId)).limit(1);
  if (!listing || listing.ownerId !== conversation.sellerId || listing.status !== 'published') {
    return NextResponse.json({ error: 'listing_unavailable' }, { status: 409 });
  }

  const [created] = await db.insert(marketplaceTransactions).values({
    conversationId: id,
    listingId: conversation.listingId,
    buyerId: conversation.buyerId,
    sellerId: conversation.sellerId,
    status: 'agreed',
    updatedAt: new Date(),
  }).onConflictDoNothing({ target: marketplaceTransactions.conversationId }).returning();

  let transaction = created;
  if (!transaction) {
    [transaction] = await db.select().from(marketplaceTransactions)
      .where(eq(marketplaceTransactions.conversationId, id)).limit(1);
  }
  if (!created) return NextResponse.json({ transaction }, { status: 200 });

  const recipientId = user.id === conversation.buyerId ? conversation.sellerId : conversation.buyerId;
  if (!(await isMessageThreadMutedForUser(id, recipientId))) {
    await db.insert(appNotifications).values({
      userId: recipientId,
      kind: 'transaction',
      title: 'Transaction tracking started',
      message: 'A buyer and seller started tracking this product handover.',
      href: `/messages/${id}`,
    });
    await sendPushToUser(recipientId, {
      title: 'ChuoBasket · transaction started',
      body: 'A transaction is ready for meeting details and confirmation.',
      url: `/messages/${id}`,
      tag: `transaction-${id}`,
    });
  }
  return NextResponse.json({ transaction }, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const conversation = await getConversation(id, user.id);
  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const [current] = await db.select().from(marketplaceTransactions)
    .where(eq(marketplaceTransactions.conversationId, id)).limit(1);
  if (!current) return NextResponse.json({ error: 'transaction_not_found' }, { status: 404 });
  if (current.status === 'completed' || current.status === 'cancelled') {
    return NextResponse.json({ transaction: current }, { status: 200 });
  }

  const now = new Date();
  if (parsed.data.action === 'set_meeting') {
    const [updated] = await db.update(marketplaceTransactions).set({
      status: 'meeting_arranged',
      meetingPlace: parsed.data.meetingPlace,
      meetingAt: parsed.data.meetingAt ? new Date(parsed.data.meetingAt) : null,
      updatedAt: now,
    }).where(eq(marketplaceTransactions.id, current.id)).returning();
    const recipientId = user.id === current.buyerId ? current.sellerId : current.buyerId;
    if (!(await isMessageThreadMutedForUser(id, recipientId))) {
      await db.insert(appNotifications).values({
        userId: recipientId,
        kind: 'transaction',
        title: 'Meeting details updated',
        message: `Meeting place: ${parsed.data.meetingPlace}`,
        href: `/messages/${id}`,
      });
      await sendPushToUser(recipientId, {
        title: 'ChuoBasket · meeting details',
        body: `Meeting place: ${parsed.data.meetingPlace}`,
        url: `/messages/${id}`,
        tag: `transaction-${id}`,
      });
    }
    return NextResponse.json({ transaction: updated });
  }

  if (current.status !== 'meeting_arranged') {
    return NextResponse.json({ error: 'meeting_not_arranged' }, { status: 409 });
  }

  const [confirmed] = await db.update(marketplaceTransactions).set({
    ...(user.id === current.buyerId ? { buyerCompletedAt: current.buyerCompletedAt ?? now } : { sellerCompletedAt: current.sellerCompletedAt ?? now }),
    updatedAt: now,
  }).where(eq(marketplaceTransactions.id, current.id)).returning();

  const bothConfirmed = Boolean(confirmed.buyerCompletedAt && confirmed.sellerCompletedAt);
  if (!bothConfirmed) {
    return NextResponse.json({ transaction: confirmed, awaitingOtherParty: true });
  }

  const [completed] = await db.update(marketplaceTransactions).set({
    status: 'completed',
    completedAt: now,
    updatedAt: now,
  }).where(eq(marketplaceTransactions.id, current.id)).returning();

  await db.update(listings).set({ status: 'sold', updatedAt: now }).where(and(
    eq(listings.id, current.listingId),
    eq(listings.ownerId, current.sellerId),
    eq(listings.status, 'published'),
  ));

  const recipients = [current.buyerId, current.sellerId];
  const notificationRecipients = [];
  for (const recipientId of recipients) {
    if (!(await isMessageThreadMutedForUser(id, recipientId))) notificationRecipients.push(recipientId);
  }
  if (notificationRecipients.length) {
    await db.insert(appNotifications).values(notificationRecipients.map((userId) => ({
      userId,
      kind: 'transaction',
      title: 'Transaction completed',
      message: 'Both buyer and seller confirmed the product handover.',
      href: `/messages/${id}`,
    })));
    await Promise.all(notificationRecipients.map((userId) => sendPushToUser(userId, {
      title: 'ChuoBasket · transaction completed',
      body: 'Both sides confirmed the handover. Thank you for using ChuoBasket.',
      url: `/messages/${id}`,
      tag: `transaction-${id}`,
    })));
  }

  return NextResponse.json({ transaction: completed, completed: true });
}
