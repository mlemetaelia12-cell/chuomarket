import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { appNotifications, listings, messageConversations } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireMarketplaceUser();

  if (!user) {
    return NextResponse.json(
      { error: 'unauthorized' },
      { status: 401 }
    );
  }
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id } = await context.params;

  const [updated] = await db
    .update(listings)
    .set({
      status: 'sold',
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(listings.id, id),
        eq(listings.ownerId, user.id),
        eq(listings.status, 'published')
      )
    )
    .returning({ id: listings.id });

  if (!updated) {
    return NextResponse.json(
      { error: 'listing_not_found' },
      { status: 404 }
    );
  }

  const conversations = await db.select({ buyerId: messageConversations.buyerId })
    .from(messageConversations)
    .where(eq(messageConversations.listingId, id));
  if (conversations.length) {
    await db.insert(appNotifications).values(conversations.map((row) => ({
      userId: row.buyerId,
      kind: 'listing_update',
      title: 'Product marked as sold',
      message: 'The seller marked the item you discussed as sold.',
      href: `/messages`,
    })));
  }
  return NextResponse.json({ ok: true });
}