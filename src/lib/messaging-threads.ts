import { and, desc, eq, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  messageConversations,
  messageThreadConversations,
  messageThreads,
  messageThreadUserState,
} from '@/db/schema';

export type ResolvedMessageThread = {
  id: string;
  participantLowId: string;
  participantHighId: string;
};

export async function ensurePairThreadForConversation(conversationId: string): Promise<string | null> {
  const [conversation] = await db
    .select({
      id: messageConversations.id,
      buyerId: messageConversations.buyerId,
      sellerId: messageConversations.sellerId,
    })
    .from(messageConversations)
    .where(eq(messageConversations.id, conversationId))
    .limit(1);

  if (!conversation || conversation.buyerId === conversation.sellerId) return null;
  const [participantLowId, participantHighId] = [conversation.buyerId, conversation.sellerId].sort();

  const [thread] = await db
    .insert(messageThreads)
    .values({ participantLowId, participantHighId })
    .onConflictDoUpdate({
      target: [messageThreads.participantLowId, messageThreads.participantHighId],
      set: { updatedAt: new Date() },
    })
    .returning({ id: messageThreads.id });

  if (!thread) return null;

  await db
    .insert(messageThreadConversations)
    .values({ threadId: thread.id, conversationId: conversation.id })
    .onConflictDoNothing({ target: messageThreadConversations.conversationId });

  return thread.id;
}

/** Idempotently maps legacy listing and wanted-product conversations into pair threads. */
export async function ensureUserMessageThreads(userId: string): Promise<void> {
  await db.execute(sql`
    INSERT INTO message_threads (participant_low_id, participant_high_id)
    SELECT DISTINCT LEAST(c.buyer_id, c.seller_id), GREATEST(c.buyer_id, c.seller_id)
    FROM message_conversations c
    WHERE c.buyer_id = ${userId}::uuid OR c.seller_id = ${userId}::uuid
    ON CONFLICT (participant_low_id, participant_high_id) DO NOTHING
  `);

  await db.execute(sql`
    INSERT INTO message_thread_conversations (thread_id, conversation_id)
    SELECT t.id, c.id
    FROM message_conversations c
    JOIN message_threads t
      ON t.participant_low_id = LEAST(c.buyer_id, c.seller_id)
     AND t.participant_high_id = GREATEST(c.buyer_id, c.seller_id)
    WHERE c.buyer_id = ${userId}::uuid OR c.seller_id = ${userId}::uuid
    ON CONFLICT (conversation_id) DO NOTHING
  `);
}

export async function resolveMessageThread(
  identifier: string,
  userId: string,
): Promise<ResolvedMessageThread | null> {
  const [directThread] = await db
    .select({
      id: messageThreads.id,
      participantLowId: messageThreads.participantLowId,
      participantHighId: messageThreads.participantHighId,
    })
    .from(messageThreads)
    .where(and(
      eq(messageThreads.id, identifier),
      or(eq(messageThreads.participantLowId, userId), eq(messageThreads.participantHighId, userId)),
    ))
    .limit(1);

  if (directThread) return directThread;

  const [legacyConversation] = await db
    .select({ id: messageConversations.id })
    .from(messageConversations)
    .where(and(
      eq(messageConversations.id, identifier),
      or(eq(messageConversations.buyerId, userId), eq(messageConversations.sellerId, userId)),
    ))
    .limit(1);
  if (!legacyConversation) return null;

  const legacyThreadId = await ensurePairThreadForConversation(legacyConversation.id);
  if (!legacyThreadId) return null;

  const [thread] = await db
    .select({
      id: messageThreads.id,
      participantLowId: messageThreads.participantLowId,
      participantHighId: messageThreads.participantHighId,
    })
    .from(messageThreads)
    .where(and(
      eq(messageThreads.id, legacyThreadId),
      or(eq(messageThreads.participantLowId, userId), eq(messageThreads.participantHighId, userId)),
    ))
    .limit(1);

  return thread ?? null;
}

export async function getThreadConversationIds(threadId: string): Promise<string[]> {
  const rows = await db
    .select({ id: messageThreadConversations.conversationId })
    .from(messageThreadConversations)
    .where(eq(messageThreadConversations.threadId, threadId));
  return rows.map((row) => row.id);
}

export async function resolveThreadContext(
  threadId: string,
  requestedContextId?: string | null,
): Promise<string | null> {
  if (requestedContextId) {
    const [requested] = await db
      .select({ id: messageThreadConversations.conversationId })
      .from(messageThreadConversations)
      .where(and(
        eq(messageThreadConversations.threadId, threadId),
        eq(messageThreadConversations.conversationId, requestedContextId),
      ))
      .limit(1);
    return requested?.id ?? null;
  }

  const [context] = await db
    .select({ id: messageConversations.id })
    .from(messageThreadConversations)
    .innerJoin(messageConversations, eq(messageThreadConversations.conversationId, messageConversations.id))
    .where(eq(messageThreadConversations.threadId, threadId))
    .orderBy(desc(messageConversations.updatedAt))
    .limit(1);

  return context?.id ?? null;
}

export async function isMessageThreadMutedForUser(conversationId: string, userId: string): Promise<boolean> {
  const threadId = await ensurePairThreadForConversation(conversationId);
  if (!threadId) return false;

  const [state] = await db
    .select({ isMuted: messageThreadUserState.isMuted })
    .from(messageThreadUserState)
    .where(and(
      eq(messageThreadUserState.threadId, threadId),
      eq(messageThreadUserState.userId, userId),
    ))
    .limit(1);

  return state?.isMuted === true;
}
