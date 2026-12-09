import { and, eq, ne } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { appNotifications, favorites, listings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { sendPushToUser } from '@/lib/web-push';

const schema = z.object({ priceTsh: z.number().int().positive().max(1000000000) });
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  if (!(await enforceUserRateLimit(request, 'listing-price-drop', user.id, 8, 12, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_price' }, { status: 400 });

  const [current] = await db.select({
    id: listings.id,
    title: listings.title,
    priceTsh: listings.priceTsh,
  }).from(listings).where(and(
    eq(listings.id, id),
    eq(listings.ownerId, user.id),
    eq(listings.status, 'published'),
  )).limit(1);
  if (!current) return NextResponse.json({ error: 'listing_not_found' }, { status: 404 });
  if (parsed.data.priceTsh >= current.priceTsh) return NextResponse.json({ error: 'price_must_decrease' }, { status: 409 });

  const [updated] = await db.update(listings).set({
    priceTsh: parsed.data.priceTsh,
    updatedAt: new Date(),
  }).where(eq(listings.id, id)).returning({ id: listings.id, priceTsh: listings.priceTsh });
  const savedBy = await db.select({ userId: favorites.userId }).from(favorites).where(and(
    eq(favorites.listingId, id),
    ne(favorites.userId, user.id),
  )).limit(500);

  if (savedBy.length) {
    const alertMessage = `${current.title}: now TSh ${parsed.data.priceTsh.toLocaleString('en-TZ')} (was TSh ${current.priceTsh.toLocaleString('en-TZ')}).`;
    await db.insert(appNotifications).values(savedBy.map((item) => ({
      userId: item.userId,
      kind: 'price_drop',
      title: 'A saved item just dropped in price',
      message: alertMessage,
      href: `/listing/${id}`,
    })));
    await Promise.all(savedBy.map((item) => sendPushToUser(item.userId, {
      title: 'ChuoBasket · price drop',
      body: alertMessage,
      url: `/listing/${id}`,
      tag: `price-drop-${id}`,
    })));
  }

  return NextResponse.json({ ok: true, listing: updated, notified: savedBy.length });
}
