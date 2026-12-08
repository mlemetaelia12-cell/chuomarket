import { NextResponse } from 'next/server';
import { and, eq, gte, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { listings, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

const schema = z.object({ listingId: z.string().uuid() });

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_listing' }, { status: 400 });

  try {
    const result = await db.transaction(async (tx) => {
      const listing = await tx.query.listings.findFirst({
        where: and(
          eq(listings.id, parsed.data.listingId),
          eq(listings.ownerId, user.id),
          eq(listings.status, 'published'),
        ),
      });
      if (!listing) return { kind: 'listing_not_found' as const };

      const [credit] = await tx
        .update(users)
        .set({
          featuredDaysCredit: sql`${users.featuredDaysCredit} - 2`,
          updatedAt: new Date(),
        })
        .where(and(eq(users.id, user.id), gte(users.featuredDaysCredit, 2)))
        .returning({ featuredDaysCredit: users.featuredDaysCredit });
      if (!credit) return { kind: 'insufficient_credit' as const };

      const [updated] = await tx
        .update(listings)
        .set({
          featuredUntil: sql`GREATEST(COALESCE(${listings.featuredUntil}, now()), now()) + interval '2 days'`,
          updatedAt: new Date(),
        })
        .where(and(eq(listings.id, listing.id), eq(listings.ownerId, user.id), eq(listings.status, 'published')))
        .returning({ featuredUntil: listings.featuredUntil });
      if (!updated) throw new Error('listing_unavailable');

      return {
        kind: 'success' as const,
        featuredUntil: updated.featuredUntil?.toISOString() ?? null,
        featuredDaysCredit: credit.featuredDaysCredit,
      };
    });

    if (result.kind === 'listing_not_found') {
      return NextResponse.json({ error: 'listing_not_found' }, { status: 404 });
    }
    if (result.kind === 'insufficient_credit') {
      return NextResponse.json({ error: 'insufficient_featured_credit' }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      featuredUntil: result.featuredUntil,
      featuredDaysCredit: result.featuredDaysCredit,
    });
  } catch (error) {
    console.error('Featured redemption transaction failed.', error);
    return NextResponse.json({ error: 'action_failed' }, { status: 500 });
  }
}
