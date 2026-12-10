import { and, asc, desc, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import {
  chatMessages,
  chatMessageReactions,
  chatMessageUserStates,
  messageTypingStates,
  listingImages,
  listings,
  messageConversations,
  messageThreadConversations,
  sellerReviews,
  universities,
  users,
  userBlocks,
  wantedProductOffers,
  wantedProducts,
} from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { r2PublicUrl } from '@/lib/r2';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import {
  getThreadConversationIds,
  resolveMessageThread,
  resolveThreadContext,
} from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
const privateKeyPattern = /^chat\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i;

export async function GET(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428, headers: { 'Cache-Control': 'no-store' } });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const thread = await resolveMessageThread(id, user.id);
  if (!thread) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const contextIds = await getThreadConversationIds(thread.id);
  if (contextIds.length === 0) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const requestedContextId = new URL(request.url).searchParams.get('contextId');
  const selectedContextId = await resolveThreadContext(thread.id, requestedContextId);
  if (!selectedContextId) return NextResponse.json({ error: 'invalid_context' }, { status: 400 });

  const buyer = alias(users, 'conversation_buyer');
  const seller = alias(users, 'conversation_seller');
  const reply = alias(chatMessages, 'reply_target');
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
      listingImage: sql<string | null>`coalesce(${listingImages.fileUrl}, ${wantedProducts.photoUrls}->>0)`,
      buyerId: messageConversations.buyerId,
      sellerId: messageConversations.sellerId,
      buyerUsername: buyer.username,
      sellerUsername: seller.username,
      buyerProfileImageUrl: buyer.profileImageUrl,
      sellerProfileImageUrl: seller.profileImageUrl,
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
    .where(eq(messageConversations.id, selectedContextId))
    .orderBy(asc(listingImages.sortOrder))
    .limit(1);

  if (!conversation) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const contexts = await db
    .select({
      conversationId: messageConversations.id,
      listingId: listings.id,
      wantedProductId: wantedProducts.id,
      isWanted: sql<boolean>`${messageConversations.wantedProductOfferId} IS NOT NULL`,
      title: sql<string>`coalesce(${listings.title}, ${wantedProducts.title})`,
      priceTsh: sql<number>`coalesce(${listings.priceTsh}, ${wantedProductOffers.offeredPriceTsh})`,
      status: sql<string>`coalesce(${listings.status}::text, ${wantedProducts.status}::text)`,
      isReserved: sql<boolean>`coalesce(${listings.isReserved}, false)`,
      imageUrl: sql<string | null>`coalesce((
        SELECT li.file_url FROM ${listingImages} li
        WHERE li.listing_id = ${listings.id}
        ORDER BY li.sort_order ASC
        LIMIT 1
      ), ${wantedProducts.photoUrls}->>0)`,
    })
    .from(messageThreadConversations)
    .innerJoin(messageConversations, eq(messageThreadConversations.conversationId, messageConversations.id))
    .leftJoin(listings, eq(messageConversations.listingId, listings.id))
    .leftJoin(wantedProductOffers, eq(messageConversations.wantedProductOfferId, wantedProductOffers.id))
    .leftJoin(wantedProducts, eq(wantedProductOffers.requestId, wantedProducts.id))
    .where(eq(messageThreadConversations.threadId, thread.id))
    .orderBy(desc(messageConversations.updatedAt))
    .limit(25);

  const visibleAt = new Date();
  await db.update(chatMessages)
    .set({ deliveredAt: visibleAt })
    .where(and(
      inArray(chatMessages.conversationId, contextIds),
      ne(chatMessages.senderId, user.id),
      isNull(chatMessages.readAt),
    ));

  const rawRows = await db
    .select({
      id: chatMessages.id,
      conversationId: chatMessages.conversationId,
      senderId: chatMessages.senderId,
      senderUsername: users.username,
      senderProfileImageUrl: users.profileImageUrl,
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
      deletedAt: chatMessages.deletedAt,
    })
    .from(chatMessages)
    .innerJoin(users, eq(chatMessages.senderId, users.id))
    .leftJoin(listings, eq(chatMessages.sharedListingId, listings.id))
    .leftJoin(reply, eq(chatMessages.replyToMessageId, reply.id))
    .where(inArray(chatMessages.conversationId, contextIds))
    .orderBy(desc(chatMessages.createdAt))
    .limit(150);

  const hiddenRows = await db.select({ messageId: chatMessageUserStates.messageId })
    .from(chatMessageUserStates).where(eq(chatMessageUserStates.userId, user.id));
  const hiddenIds = new Set(hiddenRows.map((row) => row.messageId));
  const visibleRows = rawRows.filter((row) => !hiddenIds.has(row.id));
  const reactionRows = visibleRows.length
    ? await db.select({ messageId: chatMessageReactions.messageId, userId: chatMessageReactions.userId, emoji: chatMessageReactions.emoji })
      .from(chatMessageReactions).where(inArray(chatMessageReactions.messageId, visibleRows.map((row) => row.id)))
    : [];
  const reactionMap = new Map<string, { userId: string; emoji: string }[]>();
  for (const reaction of reactionRows) {
    const current = reactionMap.get(reaction.messageId) ?? [];
    current.push({ userId: reaction.userId, emoji: reaction.emoji });
    reactionMap.set(reaction.messageId, current);
  }
  const messages = [...visibleRows].reverse().map((row) => ({ ...row, deleted: Boolean(row.deletedAt), reactions: reactionMap.get(row.id) ?? [] })).map((row) => {
    if (row.kind === 'audio') {
      return {
        ...row,
        audioUrl: `/api/messages/conversations/${row.conversationId}/audio/${row.id}`,
      };
    }
    if (row.kind !== 'image' || !row.imageUrl) return row;

    const isPrivateKey = privateKeyPattern.test(row.imageUrl)
      && row.imageUrl.startsWith(`chat/${row.conversationId}/${row.senderId}/`);
    const isLegacyPublicChatImage = Boolean(r2PublicUrl)
      && row.imageUrl.startsWith(`${r2PublicUrl}/chat/${row.senderId}/`);

    if (!isPrivateKey && !isLegacyPublicChatImage) return row;

    return {
      ...row,
      imageUrl: `/api/messages/conversations/${row.conversationId}/image?key=${encodeURIComponent(row.imageUrl)}`,
    };
  });

  const counterpartId = thread.participantLowId === user.id
    ? thread.participantHighId
    : thread.participantLowId;
  const [counterpartPresence] = await db.select({ lastSeenAt: users.lastSeenAt })
    .from(users).where(eq(users.id, counterpartId)).limit(1);
  const [typingState] = await db.select({ typingUntil: messageTypingStates.typingUntil })
    .from(messageTypingStates).where(and(
      eq(messageTypingStates.threadId, thread.id),
      eq(messageTypingStates.userId, counterpartId),
      gt(messageTypingStates.typingUntil, new Date()),
    )).limit(1);
  const counterpartLastSeenAt = counterpartPresence?.lastSeenAt ?? null;
  const counterpartOnline = Boolean(counterpartLastSeenAt && Date.now() - counterpartLastSeenAt.getTime() < 90_000);
  const counterpartTyping = Boolean(typingState?.typingUntil && typingState.typingUntil > new Date());
  const [blockedByMeRow] = await db.select({ id: userBlocks.id }).from(userBlocks).where(and(
    eq(userBlocks.blockerId, user.id), eq(userBlocks.blockedUserId, counterpartId),
  )).limit(1);
  const [blockedMeRow] = await db.select({ id: userBlocks.id }).from(userBlocks).where(and(
    eq(userBlocks.blockerId, counterpartId), eq(userBlocks.blockedUserId, user.id),
  )).limit(1);
  const counterpartUsername = conversation.buyerId === user.id
    ? conversation.sellerUsername
    : conversation.buyerUsername;

  return NextResponse.json({
    conversation: {
      ...conversation,
      threadId: thread.id,
      contextConversationId: selectedContextId,
      contexts,
      isBuyer: conversation.buyerId === user.id,
      counterpartId,
      counterpartUsername,
      counterpartLastSeenAt,
      counterpartOnline,
      counterpartTyping,
      blockedByMe: Boolean(blockedByMeRow),
      blockedMe: Boolean(blockedMeRow),
    },
    messages,
    currentUserId: user.id,
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
