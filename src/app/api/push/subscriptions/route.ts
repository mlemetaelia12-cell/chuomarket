import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { pushSubscriptions } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { isWebPushConfigured } from '@/lib/web-push';

export const dynamic = 'force-dynamic';

function allowedPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowed = host === 'fcm.googleapis.com'
      || host === 'web.push.apple.com'
      || host === 'push.services.mozilla.com'
      || host.endsWith('.push.services.mozilla.com')
      || host === 'notify.windows.com'
      || host.endsWith('.notify.windows.com');
    return url.protocol === 'https:' && (!url.port || url.port === '443') && !url.username && !url.password && allowed;
  } catch {
    return false;
  }
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(40).max(160),
    auth: z.string().min(16).max(80),
  }),
});

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const [subscription] = await db.select({ id: pushSubscriptions.id })
      .from(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id)).limit(1);
    return NextResponse.json({
      subscribed: Boolean(subscription),
      enabled: isWebPushConfigured(),
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    console.error('[push] subscription status lookup failed', error);
    return NextResponse.json({ error: 'push_storage_unavailable' }, {
      status: 503,
      headers: { 'Cache-Control': 'private, no-store, max-age=0' },
    });
  }
}

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  if (!isWebPushConfigured()) return NextResponse.json({ error: 'push_not_configured' }, { status: 503 });

  const parsed = subscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_subscription' }, { status: 400 });
  if (!allowedPushEndpoint(parsed.data.endpoint)) return NextResponse.json({ error: 'invalid_subscription' }, { status: 400 });

  try {
    const [existing] = await db.select({
      userId: pushSubscriptions.userId,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    }).from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, parsed.data.endpoint))
      .limit(1);

    if (existing?.userId === user.id
      && existing.p256dh === parsed.data.keys.p256dh
      && existing.auth === parsed.data.keys.auth) {
      return NextResponse.json({ ok: true, unchanged: true });
    }

    if (!(await enforceUserRateLimit(request, 'push-subscribe', user.id, 10, 20, 3600))) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }

    await db.insert(pushSubscriptions).values({
      userId: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId: user.id,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        updatedAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error('[push] subscription save failed', error);
    return NextResponse.json({ error: 'push_storage_unavailable' }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await enforceUserRateLimit(request, 'push-unsubscribe', user.id, 10, 20, 3600))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const body = z.object({ endpoint: z.string().url().max(2048) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  await db.delete(pushSubscriptions).where(and(
    eq(pushSubscriptions.userId, user.id),
    eq(pushSubscriptions.endpoint, body.data.endpoint),
  ));
  return NextResponse.json({ ok: true });
}
