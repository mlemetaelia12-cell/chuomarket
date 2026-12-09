import { desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { messageConversations, users, wantedProductOffers, wantedProducts } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });

  const buyer = alias(users, 'wanted_offer_buyer');
  const rows = await db.select({
    id: wantedProductOffers.id,
    requestId: wantedProducts.id,
    requestTitle: wantedProducts.title,
    requestStatus: wantedProducts.status,
    preferredLocation: wantedProducts.preferredLocation,
    offeredPriceTsh: wantedProductOffers.offeredPriceTsh,
    condition: wantedProductOffers.condition,
    sellerLocation: wantedProductOffers.sellerLocation,
    details: wantedProductOffers.details,
    photoUrls: wantedProductOffers.photoUrls,
    status: wantedProductOffers.status,
    createdAt: wantedProductOffers.createdAt,
    buyerUsername: buyer.username,
    conversationId: messageConversations.id,
  }).from(wantedProductOffers)
    .innerJoin(wantedProducts, eq(wantedProductOffers.requestId, wantedProducts.id))
    .innerJoin(buyer, eq(wantedProducts.buyerId, buyer.id))
    .leftJoin(messageConversations, eq(messageConversations.wantedProductOfferId, wantedProductOffers.id))
    .where(eq(wantedProductOffers.sellerId, user.id))
    .orderBy(desc(wantedProductOffers.updatedAt))
    .limit(100);

  return NextResponse.json({ offers: rows }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
