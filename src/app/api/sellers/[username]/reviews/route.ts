import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { messageConversations, listings, sellerReviews, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

type Context = { params: Promise<{ username: string }> };
const schema = z.object({
  listingId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export async function POST(request: Request, context: Context) {
  const reviewer = await requireMarketplaceUser();
  if (!reviewer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(reviewer.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  if (!(await enforceUserRateLimit(request, 'seller-review', reviewer.id, 6, 10, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const { username } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_review' }, { status: 400 });
  const seller = await db.query.users.findFirst({ where: eq(users.username, username.toLowerCase()) });
  if (!seller || seller.id === reviewer.id) return NextResponse.json({ error: 'not_allowed' }, { status: 403 });

  const [listing] = await db.select({ id: listings.id }).from(listings).where(and(
    eq(listings.id, parsed.data.listingId),
    eq(listings.ownerId, seller.id),
    eq(listings.status, 'sold'),
  )).limit(1);
  if (!listing) return NextResponse.json({ error: 'sold_listing_required' }, { status: 403 });

  const [conversation] = await db.select({ id: messageConversations.id }).from(messageConversations).where(and(
    eq(messageConversations.listingId, listing.id),
    eq(messageConversations.buyerId, reviewer.id),
    eq(messageConversations.sellerId, seller.id),
  )).limit(1);
  if (!conversation) return NextResponse.json({ error: 'conversation_required' }, { status: 403 });

  const [created] = await db.insert(sellerReviews).values({
    listingId: listing.id,
    sellerId: seller.id,
    reviewerId: reviewer.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment?.trim() || null,
  }).onConflictDoNothing({
    target: [sellerReviews.listingId, sellerReviews.reviewerId],
  }).returning({ id: sellerReviews.id });

  if (!created) return NextResponse.json({ error: 'already_reviewed' }, { status: 409 });
  return NextResponse.json({ ok: true }, { status: 201 });
}
