import 'server-only';

import { db } from '@/db';
import { adminAuditLog } from '@/db/schema';

type Actor = { id: string; username?: string | null; role: string };

/**
 * Writes one entry before an admin action runs. If this fails the request fails,
 * so no action happens without a record. Never pass passwords, codes or secrets.
 */
export async function recordAdminAction(actor: Actor, action: string, details: Record<string, unknown> = {}) {
  await db.insert(adminAuditLog).values({
    actorAuthUserId: actor.id,
    actorUsername: actor.username ?? null,
    actorRole: actor.role,
    action,
    details,
  });
}
