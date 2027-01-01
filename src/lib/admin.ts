import 'server-only';

import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { authUsers, users } from '@/db/schema';
import { hasVerifiedSession } from '@/lib/admin-two-factor';
import { getSession } from '@/lib/session';

/** An admin who has also passed two-step sign-in in this session. */
export async function getAdminActor() {
  const identity = await getAdminIdentity();
  if (!identity) return null;
  return (await hasVerifiedSession(identity.id, identity.sessionId)) ? identity : null;
}

/** Admin by role only. Use solely for the two-step sign-in screen and its API. */
export async function getAdminIdentity() {
  const session = await getSession();
  if (!session) return null;

  const authUser = await db.query.authUsers.findFirst({
    where: eq(authUsers.id, session.user.id),
  });
  if (!authUser) return null;

  const now = new Date();
  const suspensionExpired = Boolean(authUser.banned && authUser.banExpires && authUser.banExpires <= now);
  const currentlyBanned = Boolean(authUser.banned && !suspensionExpired);
  if (currentlyBanned || (authUser.role !== 'admin' && authUser.role !== 'superadmin')) {
    return null;
  }

  if (suspensionExpired) {
    await db.update(authUsers)
      .set({ banned: false, banReason: null, banExpires: null, updatedAt: now })
      .where(eq(authUsers.id, authUser.id));
  }

  const profile = await db.query.users.findFirst({
    where: eq(users.authUserId, authUser.id),
  });
  if (profile?.banned && !suspensionExpired) return null;
  if (profile?.banned && suspensionExpired) {
    await db.update(users).set({ banned: false, updatedAt: now }).where(eq(users.id, profile.id));
  }

  return {
    id: authUser.id,
    role: authUser.role,
    username: authUser.username,
    sessionId: session.session.id,
  } as const;
}
