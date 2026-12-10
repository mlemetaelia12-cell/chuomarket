import { and, desc, eq, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import {
  listings,
  messageConversations,
  messageThreads,
  messageThreadUserState,
  universities,
  users,
} from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { ensurePairThreadForConversation, ensureUserMessageThreads } from '@/lib/messaging-threads';

export const dynamic = 'force-dynamic';

const createSchema = z.object({ listingId: z.string().uuid() });

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  await ensureUserMessageThreads(user.id);
  const counterpart = alias(users, 'thread_counterpart');
  const rows = await db
    .select({
      id: messageThreads.id,
      counterpartUsername: counterpart.username,
      counterpartProfileImageUrl: counterpart.profileImageUrl,
      counterpartUniversity: sql<string | null>`(
        SELECT un.acronym
        FROM ${users} other_user
        LEFT JOIN ${universities} un ON un.id = other_user.university_id
        WHERE other_user.id = CASE
          WHEN ${messageThreads.participantLowId} = ${user.id}::uuid
          THEN ${messageThreads.participantHighId} ELSE ${messageThreads.participantLowId} END
        LIMIT 1
      )`,
      productTitles: sql<string>`coalesce((
        SELECT string_agg(DISTINCT coalesce(l.title, wp.title), ' ')
        FROM message_thread_conversations mtc
        INNER JOIN message_conversations c ON c.id = mtc.conversation_id
        LEFT JOIN ${listings} l ON l.id = c.listing_id
        LEFT JOIN wanted_product_offers wpo ON wpo.id = c.wanted_product_offer_id
        LEFT JOIN wanted_products wp ON wp.id = wpo.request_id
        WHERE mtc.thread_id = ${messageThreads.id}
      ), '')`,
      updatedAt: messageThreads.updatedAt,
      isPinned: sql<boolean>`coalesce(${messageThreadUserState.isPinned}, false)`,
      isArchived: sql<boolean>`coalesce(${messageThreadUserState.isArchived}, false)`,
      isMuted: sql<boolean>`coalesce(${messageThreadUserState.isMuted}, false)`,
      lastMessage: sql<string | null>`(
        SELECT CASE
          WHEN cm.kind = 'image' THEN 'Photo'
          WHEN cm.kind = 'product' THEN 'Shared a product'
          WHEN cm.kind = 'audio' THEN 'Voice message'
          ELSE cm.body
        END
        FROM chat_messages cm
        INNER JOIN message_thread_conversations mtc ON mtc.conversation_id = cm.conversation_id
        WHERE mtc.thread_id = ${messageThreads.id}
        ORDER BY cm.created_at DESC
        LIMIT 1
      )`,
      lastMessageAt: sql<Date | null>`(
        SELECT max(cm.created_at)
        FROM chat_messages cm
        INNER JOIN message_thread_conversations mtc ON mtc.conversation_id = cm.conversation_id
        WHERE mtc.thread_id = ${messageThreads.id}
      )`,
      unreadCount: sql<number>`(
        SELECT count(*)::int
        FROM chat_messages cm
        INNER JOIN message_thread_conversations mtc ON mtc.conversation_id = cm.conversation_id
        WHERE mtc.thread_id = ${messageThreads.id}
          AND cm.sender_id <> ${user.id}::uuid
          AND cm.read_at IS NULL
      )`,
    })
    .from(messageThreads)
    .innerJoin(counterpart, eq(
      counterpart.id,
      sql`CASE WHEN ${messageThreads.participantLowId} = ${user.id}::uuid
        THEN ${messageThreads.participantHighId} ELSE ${messageThreads.participantLowId} END`,
    ))
    .leftJoin(messageThreadUserState, and(
      eq(messageThreadUserState.threadId, messageThreads.id),
      eq(messageThreadUserState.userId, user.id),
    ))
    .where(or(
      eq(messageThreads.participantLowId, user.id),
      eq(messageThreads.participantHighId, user.id),
    ))
    .orderBy(
      desc(sql`coalesce(${messageThreadUserState.isPinned}, false)`),
      desc(sql`coalesce((
        SELECT max(cm.created_at)
        FROM chat_messages cm
        INNER JOIN message_thread_conversations mtc ON mtc.conversation_id = cm.conversation_id
        WHERE mtc.thread_id = ${messageThreads.id}
      ), ${messageThreads.updatedAt})`),
    )
    .limit(100);

  return NextResponse.json({
    conversations: rows.map((row) => ({
      ...row,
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
  const threadId = await ensurePairThreadForConversation(conversation.id);
  if (!threadId) return NextResponse.json({ error: 'thread_failed' }, { status: 500 });
  return NextResponse.json({ id: threadId }, { status: 200 });
}
