import { and, desc, eq, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { listings, messageConversationUserState, messageConversations, users, wantedProductOffers, wantedProducts } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';

const createSchema = z.object({ listingId: z.string().uuid() });

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const buyer = alias(users, 'message_buyer');
  const seller = alias(users, 'message_seller');
  const rows = await db
    .select({
      id: messageConversations.id,
      listingId: listings.id,
      wantedProductId: wantedProducts.id,
      isWanted: sql<boolean>`${messageConversations.wantedProductOfferId} IS NOT NULL`,
      listingTitle: sql<string>`coalesce(${listings.title}, ${wantedProducts.title})`,
      listingPriceTsh: sql<number>`coalesce(${listings.priceTsh}, ${wantedProductOffers.offeredPriceTsh})`,
      listingStatus: sql<string>`coalesce(${listings.status}::text, ${wantedProducts.status}::text)`,

      listingReserved: sql<boolean>`coalesce(${listings.isReserved}, false)`,
      buyerId: messageConversations.buyerId,
      sellerId: messageConversations.sellerId,
      buyerUsername: buyer.username,
      sellerUsername: seller.username,
      updatedAt: messageConversations.updatedAt,
      isPinned: sql<boolean>`coalesce(${messageConversationUserState.isPinned}, false)`,
      isArchived: sql<boolean>`coalesce(${messageConversationUserState.isArchived}, false)`,
      isMuted: sql<boolean>`coalesce(${messageConversationUserState.isMuted}, false)`,
      lastMessage: sql<string | null>`(
        SELECT CASE
          WHEN cm.kind = 'image' THEN 'Photo'
          WHEN cm.kind = 'product' THEN 'Shared a product'
          ELSE cm.body
        END
        FROM chat_messages cm
        WHERE cm.conversation_id = ${messageConversations.id}
        ORDER BY cm.created_at DESC
        LIMIT 1
      )`,
      lastMessageAt: sql<Date | null>`(
        SELECT max(cm.created_at)
        FROM chat_messages cm
        WHERE cm.conversation_id = ${messageConversations.id}
      )`,
      unreadCount: sql<number>`(
        SELECT count(*)::int
        FROM chat_messages cm
        WHERE cm.conversation_id = ${messageConversations.id}
          AND cm.sender_id <> ${user.id}::uuid
          AND cm.read_at IS NULL
      )`,
    })
    .from(messageConversations)
    .leftJoin(listings, eq(messageConversations.listingId, listings.id))
    .leftJoin(wantedProductOffers, eq(messageConversations.wantedProductOfferId, wantedProductOffers.id))
    .leftJoin(wantedProducts, eq(wantedProductOffers.requestId, wantedProducts.id))
    .innerJoin(buyer, eq(messageConversations.buyerId, buyer.id))
    .innerJoin(seller, eq(messageConversations.sellerId, seller.id))
    .where(or(eq(messageConversations.buyerId, user.id), eq(messageConversations.sellerId, user.id)))
    .orderBy(desc(sql`coalesce(${messageConversationUserState.isPinned}, false)`), desc(sql`coalesce((
      SELECT max(cm.created_at)
      FROM chat_messages cm
      WHERE cm.conversation_id = ${messageConversations.id}
    ), ${messageConversations.updatedAt})`))
    .limit(100);

  return NextResponse.json({
    conversations: rows.map((row) => ({
      ...row,
      counterpartUsername: row.buyerId === user.id ? row.sellerUsername : row.buyerUsername,
      unreadCount: Number(row.unreadCount ?? 0),
    })),
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  if (!(await enforceUserRateLimit(request, 'message-conversation-create', user.id, 20, 30, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const [listing] = await db
    .select({ id: listings.id, ownerId: listings.ownerId, status: listings.status })
    .from(listings)
    .where(eq(listings.id, parsed.data.listingId))
    .limit(1);

  if (!listing || listing.status !== 'published') {
    return NextResponse.json({ error: 'listing_unavailable' }, { status: 404 });
  }
  if (listing.ownerId === user.id) {
    return NextResponse.json({ error: 'own_listing' }, { status: 403 });
  }

  const [conversation] = await db
    .insert(messageConversations)
    .values({ listingId: listing.id, buyerId: user.id, sellerId: listing.ownerId })
    .onConflictDoUpdate({
      target: [messageConversations.listingId, messageConversations.buyerId],
      targetWhere: sql`${messageConversations.listingId} IS NOT NULL`,
      set: { updatedAt: new Date() },
    })
    .returning({ id: messageConversations.id });

  if (!conversation) return NextResponse.json({ error: 'conversation_failed' }, { status: 500 });
  return NextResponse.json({ id: conversation.id }, { status: 200 });
}
