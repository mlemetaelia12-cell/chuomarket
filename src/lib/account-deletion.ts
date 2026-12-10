import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { count, eq, inArray, or } from 'drizzle-orm';

import { db } from '@/db';
import {
  chatMessages,
  messageConversations,
  orders,
  users,
} from '@/db/schema';
import {
  getPrivateR2Bucket,
  getR2Client,
  r2Bucket,
  r2PublicUrl,
} from '@/lib/r2';

async function deleteKeys(
  client: ReturnType<typeof getR2Client>,
  bucket: string,
  keys: string[],
) {
  const uniqueKeys = [...new Set(keys)].filter(Boolean);

  for (let offset = 0; offset < uniqueKeys.length; offset += 1000) {
    const batch = uniqueKeys.slice(offset, offset + 1000);
    if (batch.length === 0) continue;

    const result = await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: true,
        },
      }),
    );

    if (result.Errors?.length) {
      throw new Error('One or more account files could not be deleted from storage.');
    }
  }
}

async function deletePrefix(
  client: ReturnType<typeof getR2Client>,
  bucket: string,
  prefix: string,
) {
  let continuationToken: string | undefined;

  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );

    const keys = (page.Contents ?? [])
      .map((item) => item.Key)
      .filter((key): key is string => Boolean(key));

    await deleteKeys(client, bucket, keys);
    continuationToken = page.IsTruncated
      ? page.NextContinuationToken
      : undefined;
  } while (continuationToken);
}

function getOwnedPublicObjectKey(value: string): string | null {
  if (!r2PublicUrl) return null;

  try {
    const base = new URL(r2PublicUrl);
    const objectUrl = new URL(value);
    const basePath = base.pathname.replace(/\/$/, '');

    if (
      base.protocol !== 'https:' ||
      objectUrl.protocol !== 'https:' ||
      objectUrl.origin !== base.origin ||
      objectUrl.search ||
      objectUrl.hash ||
      !objectUrl.pathname.startsWith(`${basePath}/`)
    ) {
      return null;
    }

    const key = decodeURIComponent(
      objectUrl.pathname.slice(basePath.length + 1),
    );

    return key.startsWith('chat/') && !key.includes('..') ? key : null;
  } catch {
    return null;
  }
}

/**
 * Remove user-owned files before Better Auth removes the identity.
 * If storage cleanup fails, deletion is stopped so the account is not
 * removed while its private files remain orphaned.
 */
export async function cleanupAccountStorage(authUserId: string) {
  const profile = await db.query.users.findFirst({
    where: eq(users.authUserId, authUserId),
    columns: { id: true },
  });

  if (!profile) return;

  const conversations = await db
    .select({ id: messageConversations.id })
    .from(messageConversations)
    .where(
      or(
        eq(messageConversations.buyerId, profile.id),
        eq(messageConversations.sellerId, profile.id),
      ),
    );

  const conversationIds = conversations.map((conversation) => conversation.id);
  const legacyChatImages = conversationIds.length
    ? await db
        .select({ imageUrl: chatMessages.imageUrl })
        .from(chatMessages)
        .where(inArray(chatMessages.conversationId, conversationIds))
    : [];

  const publicChatKeys = legacyChatImages
    .map((message) =>
      message.imageUrl ? getOwnedPublicObjectKey(message.imageUrl) : null,
    )
    .filter((key): key is string => Boolean(key));

  if (!r2Bucket && !getPrivateR2Bucket()) return;

  const client = getR2Client();

  if (r2Bucket) {
    for (const prefix of [
      `listings/${profile.id}/`,
      `housing/${profile.id}/`,
      `services/${profile.id}/`,
      // Older chat images were stored under the sender's user ID.
      `chat/${profile.id}/`,
    ]) {
      await deletePrefix(client, r2Bucket, prefix);
    }

    await deleteKeys(client, r2Bucket, publicChatKeys);
  }

  const privateBucket = getPrivateR2Bucket();
  if (privateBucket) {
    for (const prefix of [
      `community/${profile.id}/`,
      `library/${profile.id}/`,
      // A conversation is removed with the account, so its media is removed too.
      ...conversationIds.map((id) => `chat/${id}/`),
    ]) {
      await deletePrefix(client, privateBucket, prefix);
    }
  }
}

/**
 * Remove the marketplace profile and all cascading user content.
 * Payment/order rows are retained for accounting and legal purposes, but
 * reassigned to a non-login, non-identifying archive profile first.
 */
export async function removeMarketplaceProfile(authUserId: string) {
  const profile = await db.query.users.findFirst({
    where: eq(users.authUserId, authUserId),
    columns: { id: true },
  });

  if (!profile) return;

  await db.transaction(async (tx) => {
    const [orderSummary] = await tx
      .select({ total: count() })
      .from(orders)
      .where(eq(orders.userId, profile.id));

    if (Number(orderSummary?.total ?? 0) > 0) {
      const archiveUsername = `deleted_${profile.id.replace(/-/g, '').slice(0, 16)}`;
      const [archiveProfile] = await tx
        .insert(users)
        .values({
          username: archiveUsername,
          passwordHash: '',
          role: 'user',
          banned: true,
        })
        .returning({ id: users.id });

      if (!archiveProfile) {
        throw new Error('Could not create an anonymised order archive profile.');
      }

      await tx
        .update(orders)
        .set({ userId: archiveProfile.id })
        .where(eq(orders.userId, profile.id));
    }

    // All other user-owned content is removed by the schema's cascade rules.
    await tx.delete(users).where(eq(users.id, profile.id));
  });
}
