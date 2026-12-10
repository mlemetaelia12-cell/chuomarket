import { and, asc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { chatMessages, listingImages, listings, messageConversations, sellerReviews, universities, users, wantedProductOffers, wantedProducts } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { r2PublicUrl } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const privateKeyPattern = /^chat\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i;

export async function GET(_request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
      return NextResponse.json({ error: 'terms_required' }, { status: 428, headers: { 'Cache-Control': 'no-store' } });
    }
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const buyer = alias(users, 'conversation_buyer');
  const seller = alias(users, 'conversation_seller');
  const [conversation] = await db
    .select({
      id: messageConversations.id,
      listingId: listings.id,
      wantedProductId: wantedProducts.id,
      isWanted: sql<boolean>`${messageConversations.wantedProductOfferId} IS NOT NULL`,
      listingTitle: sql<string>`coalesce(${listings.title}, ${wantedProducts.title})`,
      listingDescription: sql<string>`coalesce(${listings.description}, ${wantedProducts.description})`,
      listingPriceTsh: sql<number>`coalesce(${listings.priceTsh}, ${wantedProductOffers.offeredPriceTsh})`,
      listingStatus: sql<string>`coalesce(${listings.status}::text, ${wantedProducts.status}::text)`,
      listingReserved: sql<boolean>`coalesce(${listings.isReserved}, false)`,
      listingMeetingPlace: sql<string>`coalesce(${listings.meetingPlace}, ${wantedProductOffers.sellerLocation}, ${wantedProducts.preferredLocation})`,
      listingImage: listingImages.fileUrl,
      buyerId: messageConversations.buyerId,
      sellerId: messageConversations.sellerId,
      buyerUsername: buyer.username,
      sellerUsername: seller.username,
      sellerUniversity: universities.acronym,
      hasReviewed: sql<boolean>`exists (select 1 from ${sellerReviews} where ${sellerReviews.listingId} = ${listings.id} and ${sellerReviews.reviewerId} = ${user.id})`,
    })
    .from(messageConversations)
    .leftJoin(listings, eq(messageConversations.listingId, listings.id))
    .leftJoin(wantedProductOffers, eq(messageConversations.wantedProductOfferId, wantedProductOffers.id))
    .leftJoin(wantedProducts, eq(wantedProductOffers.requestId, wantedProducts.id))
    .innerJoin(buyer, eq(messageConversations.buyerId, buyer.id))
    .innerJoin(seller, eq(messageConversations.sellerId, seller.id))
    .leftJoin(universities, eq(seller.universityId, universities.id))
    .leftJoin(listingImages, eq(listingImages.listingId, listings.id))
    .where(and(
      eq(messageConversations.id, id),
      or(eq(messageConversations.buyerId, user.id), eq(messageConversations.sellerId, user.id)),
    ))
    .orderBy(asc(listingImages.sortOrder))
    .limit(1);

  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const visibleAt = new Date();
  await db.update(chatMessages)
    .set({ deliveredAt: visibleAt, readAt: visibleAt })
    .where(and(
      eq(chatMessages.conversationId, id),
      ne(chatMessages.senderId, user.id),
      isNull(chatMessages.readAt),
    ));

  const reply = alias(chatMessages, 'reply_target');
  const rows = await db
    .select({
      id: chatMessages.id,
      senderId: chatMessages.senderId,
      senderUsername: users.username,
      kind: chatMessages.kind,
      body: chatMessages.body,
      imageUrl: chatMessages.imageUrl,
      sharedListingId: chatMessages.sharedListingId,
      sharedListingTitle: listings.title,
      sharedListingPriceTsh: listings.priceTsh,
      replyToMessageId: chatMessages.replyToMessageId,
      replyToBody: reply.body,
      audioMimeType: chatMessages.audioMimeType,
      audioDurationMs: chatMessages.audioDurationMs,
      deliveredAt: chatMessages.deliveredAt,
      createdAt: chatMessages.createdAt,
      readAt: chatMessages.readAt,
    })
    .from(chatMessages)
    .innerJoin(users, eq(chatMessages.senderId, users.id))
    .leftJoin(listings, eq(chatMessages.sharedListingId, listings.id))
    .leftJoin(reply, eq(chatMessages.replyToMessageId, reply.id))
    .where(eq(chatMessages.conversationId, id))
    .orderBy(asc(chatMessages.createdAt))
    .limit(150);

  const messages = rows.map((row) => {
    if (row.kind === 'audio') {
      return { ...row, audioUrl: `/api/messages/conversations/${id}/audio/${row.id}` };
    }
    if (row.kind !== 'image' || !row.imageUrl) return row;

    const isPrivateKey = privateKeyPattern.test(row.imageUrl)
      && row.imageUrl.startsWith(`chat/${id}/${row.senderId}/`);
    const isLegacyPublicChatImage = Boolean(r2PublicUrl)
      && row.imageUrl.startsWith(`${r2PublicUrl}/chat/${row.senderId}/`);

    if (!isPrivateKey && !isLegacyPublicChatImage) return row;

    return {
      ...row,
      imageUrl: `/api/messages/conversations/${id}/image?key=${encodeURIComponent(row.imageUrl)}`,
    };
  });

  return NextResponse.json({
    conversation: {
      ...conversation,
      isBuyer: conversation.buyerId === user.id,
      counterpartUsername: conversation.buyerId === user.id ? conversation.sellerUsername : conversation.buyerUsername,
    },
    messages,
    currentUserId: user.id,
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
