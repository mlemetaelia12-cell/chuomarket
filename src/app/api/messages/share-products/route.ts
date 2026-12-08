import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { listingImages, listings } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
      return NextResponse.json({ error: 'terms_required' }, { status: 428, headers: { 'Cache-Control': 'no-store' } });
    }
  const rows = await db
    .select({
      id: listings.id,
      title: listings.title,
      priceTsh: listings.priceTsh,
      imageUrl: listingImages.fileUrl,
    })
    .from(listings)
    .leftJoin(listingImages, eq(listingImages.listingId, listings.id))
    .where(and(eq(listings.ownerId, user.id), eq(listings.status, 'published')))
    .orderBy(desc(listings.createdAt), listingImages.sortOrder)
    .limit(60);
  const unique = new Map<string, typeof rows[number]>();
  for (const row of rows) if (!unique.has(row.id)) unique.set(row.id, row);
  return NextResponse.json({ products: [...unique.values()] }, { headers: { 'Cache-Control': 'private, no-store' } });
}
