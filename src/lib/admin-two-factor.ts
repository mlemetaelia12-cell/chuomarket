import 'server-only';

import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { and, eq, gt, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { adminTwoFactor, adminTwoFactorSessions } from '@/db/schema';
import { createTotpSecret, matchTotp } from '@/lib/totp';

const SESSION_HOURS = 12;
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// The secret is stored encrypted. Changing BETTER_AUTH_SECRET means admins must set up again.
function key() {
  return Buffer.from(hkdfSync('sha256', process.env.BETTER_AUTH_SECRET ?? '', 'chuobasket', 'admin-two-factor', 32));
}

function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
}

function decrypt(value: string) {
  const [iv, tag, data] = value.split('.').map((part) => Buffer.from(part, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

const normalizeRecovery = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashRecovery = (code: string) => createHash('sha256').update(normalizeRecovery(code)).digest('hex');

export async function hasVerifiedSession(authUserId: string, sessionId: string) {
  const [row] = await db
    .select({ sessionId: adminTwoFactorSessions.sessionId })
    .from(adminTwoFactorSessions)
    .innerJoin(adminTwoFactor, eq(adminTwoFactor.authUserId, adminTwoFactorSessions.authUserId))
    .where(and(
      eq(adminTwoFactorSessions.sessionId, sessionId),
      eq(adminTwoFactorSessions.authUserId, authUserId),
      gt(adminTwoFactorSessions.expiresAt, new Date()),
      isNotNull(adminTwoFactor.confirmedAt),
    ))
    .limit(1);
  return Boolean(row);
}

export async function isEnrolled(authUserId: string) {
  const row = await db.query.adminTwoFactor.findFirst({ where: eq(adminTwoFactor.authUserId, authUserId) });
  return Boolean(row?.confirmedAt);
}

/** Starts (or restarts) setup. Returns null if setup is already complete. */
export async function startEnrolment(authUserId: string) {
  const secret = createTotpSecret();
  const values = { secretEncrypted: encrypt(secret), recoveryHashes: [] as string[], lastUsedStep: null, updatedAt: new Date() };
  const [row] = await db
    .insert(adminTwoFactor)
    .values({ authUserId, ...values })
    .onConflictDoUpdate({
      target: adminTwoFactor.authUserId,
      set: values,
      setWhere: isNull(adminTwoFactor.confirmedAt),
    })
    .returning({ authUserId: adminTwoFactor.authUserId });
  return row ? secret : null;
}

async function markSession(authUserId: string, sessionId: string) {
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await db.delete(adminTwoFactorSessions).where(lt(adminTwoFactorSessions.expiresAt, new Date()));
  await db
    .insert(adminTwoFactorSessions)
    .values({ sessionId, authUserId, expiresAt })
    .onConflictDoUpdate({ target: adminTwoFactorSessions.sessionId, set: { authUserId, expiresAt } });
}

export type VerifyResult =
  | { ok: true; recoveryCodes?: string[]; usedRecoveryCode?: boolean }
  | { ok: false; error: 'not_set_up' | 'locked' | 'wrong_code' };

export async function verifyCode(authUserId: string, sessionId: string, input: string, confirming: boolean): Promise<VerifyResult> {
  // Count the attempt first, in one statement, so parallel guesses cannot skip the limit.
  const [row] = await db
    .update(adminTwoFactor)
    .set({
      failedAttempts: sql`CASE WHEN ${adminTwoFactor.lockedUntil} IS NOT NULL THEN 1 ELSE ${adminTwoFactor.failedAttempts} + 1 END`,
      lockedUntil: sql`CASE WHEN ${adminTwoFactor.lockedUntil} IS NULL AND ${adminTwoFactor.failedAttempts} + 1 >= ${MAX_ATTEMPTS}
        THEN now() + make_interval(mins => ${LOCK_MINUTES}) ELSE NULL END`,
    })
    .where(and(
      eq(adminTwoFactor.authUserId, authUserId),
      or(isNull(adminTwoFactor.lockedUntil), lt(adminTwoFactor.lockedUntil, sql`now()`)),
    ))
    .returning();

  if (!row) {
    const exists = await db.query.adminTwoFactor.findFirst({ where: eq(adminTwoFactor.authUserId, authUserId) });
    return { ok: false, error: exists ? 'locked' : 'not_set_up' };
  }
  if (confirming === Boolean(row.confirmedAt)) return { ok: false, error: 'not_set_up' };

  const code = input.replace(/\s/g, '');
  const step = matchTotp(decrypt(row.secretEncrypted), code);
  const clear = { failedAttempts: 0, lockedUntil: null, updatedAt: new Date() };

  if (step !== null) {
    // A code works once: the update only succeeds for a newer time step.
    const recoveryCodes = confirming
      ? Array.from({ length: 8 }, () => randomBytes(5).toString('hex').toUpperCase().replace(/(.{5})/, '$1-'))
      : undefined;
    const [used] = await db
      .update(adminTwoFactor)
      .set({
        ...clear,
        lastUsedStep: step,
        ...(recoveryCodes ? { confirmedAt: new Date(), recoveryHashes: recoveryCodes.map(hashRecovery) } : {}),
      })
      .where(and(
        eq(adminTwoFactor.authUserId, authUserId),
        or(isNull(adminTwoFactor.lastUsedStep), lt(adminTwoFactor.lastUsedStep, step)),
      ))
      .returning({ authUserId: adminTwoFactor.authUserId });
    if (!used) return { ok: false, error: 'wrong_code' };
    await markSession(authUserId, sessionId);
    return { ok: true, recoveryCodes };
  }

  if (!confirming && normalizeRecovery(code).length === 10) {
    const hash = hashRecovery(code);
    const [used] = await db
      .update(adminTwoFactor)
      .set({ ...clear, recoveryHashes: sql`array_remove(${adminTwoFactor.recoveryHashes}, ${hash})` })
      .where(and(eq(adminTwoFactor.authUserId, authUserId), sql`${hash} = ANY(${adminTwoFactor.recoveryHashes})`))
      .returning({ authUserId: adminTwoFactor.authUserId });
    if (used) {
      await markSession(authUserId, sessionId);
      return { ok: true, usedRecoveryCode: true };
    }
  }

  return { ok: false, error: 'wrong_code' };
}

export async function resetTwoFactor(authUserId: string) {
  await db.delete(adminTwoFactorSessions).where(eq(adminTwoFactorSessions.authUserId, authUserId));
  await db.delete(adminTwoFactor).where(eq(adminTwoFactor.authUserId, authUserId));
}
