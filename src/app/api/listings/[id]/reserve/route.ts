import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { listings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ isReserved: z.boolean() });

export async function PATCH(request: Request, context: Context) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  if (!(await enforceUserRateLimit(request, 'listing-reservation', user.id, 20, 40, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'listing_not_found' }, { status: 404 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const [updated] = await db.update(listings).set({
    isReserved: parsed.data.isReserved,
    updatedAt: new Date(),
  }).where(and(
    eq(listings.id, id),
    eq(listings.ownerId, user.id),
    eq(listings.status, 'published'),
  )).returning({ id: listings.id, isReserved: listings.isReserved });

  if (!updated) return NextResponse.json({ error: 'listing_not_found' }, { status: 404 });
  return NextResponse.json({ isReserved: updated.isReserved });
}
