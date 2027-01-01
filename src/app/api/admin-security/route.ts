import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminIdentity } from '@/lib/admin';
import { hasVerifiedSession, isEnrolled, startEnrolment, verifyCode } from '@/lib/admin-two-factor';
import { recordAdminAction } from '@/lib/audit';
import { enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store, max-age=0' };

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('setup') }),
  z.object({ action: z.literal('confirm'), code: z.string().min(6).max(20) }),
  z.object({ action: z.literal('verify'), code: z.string().min(6).max(20) }),
]);

export async function GET() {
  const actor = await getAdminIdentity();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  return NextResponse.json({
    enrolled: await isEnrolled(actor.id),
    verified: await hasVerifiedSession(actor.id, actor.sessionId),
  }, { headers: noStore });
}

export async function POST(request: Request) {
  const actor = await getAdminIdentity();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!(await enforceRateLimit(request, 'admin-two-factor', 20, 300))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const data = parsed.data;

  if (data.action === 'setup') {
    const secret = await startEnrolment(actor.id);
    if (!secret) return NextResponse.json({ error: 'already_set_up' }, { status: 409 });
    const label = encodeURIComponent(`ChuoBasket:${actor.username ?? 'admin'}`);
    return NextResponse.json({ secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=ChuoBasket` }, { headers: noStore });
  }

  const result = await verifyCode(actor.id, actor.sessionId, data.code, data.action === 'confirm');
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.error === 'locked' ? 429 : 400 });
  }
  if (data.action === 'confirm') await recordAdminAction(actor, 'two_factor_enabled');
  if (result.usedRecoveryCode) await recordAdminAction(actor, 'recovery_code_used');
  return NextResponse.json({ ok: true, recoveryCodes: result.recoveryCodes }, { headers: noStore });
}
