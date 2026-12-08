
import { eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { appNotifications, listings, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

const publishSchema = z.object({
  mode: z.enum(['free', 'plan']),
});

type PublishResult =
  | 'published'
  | 'invalid_mode'
  | 'user_not_found'
  | 'draft_not_found'
  | 'free_listing_used'
  | 'subscription_required'
  | 'listing_limit_reached';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireMarketplaceUser();

  if (!user) {
    return NextResponse.json(
      { error: 'unauthorized' },
      { status: 401 },
    );
  }
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }

  const { id } = await context.params;

  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: 'draft_not_found' },
      { status: 404 },
    );
  }

  const parsed = publishSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_mode' },
      { status: 400 },
    );
  }

  try {
    const queryResult = await db.execute(sql`
      SELECT public.publish_marketplace_listing(
        ${user.id}::uuid,
        ${id}::uuid,
        ${parsed.data.mode}
      ) AS result
    `);

    const row = queryResult.rows[0] as
      | { result: PublishResult }
      | undefined;

    const outcome = row?.result;

    if (outcome === 'published') {
      const published = await db.query.listings.findFirst({
        where: eq(listings.id, id),
        columns: { id: true, title: true, universityId: true },
      });
      if (published?.universityId) {
        const campusUsers = await db.select({ id: users.id })
          .from(users)
          .where(eq(users.universityId, published.universityId))
          .limit(500);
        const recipients = campusUsers.filter((person) => person.id !== user.id);
        if (recipients.length) {
          await db.insert(appNotifications).values(recipients.map((person) => ({
            userId: person.id,
            kind: 'new_listing',
            title: 'New item on your campus',
            message: `${published.title} is now available on ChuoBasket.`,
            href: `/listing/${published.id}`,
          })));
        }
      }
      return NextResponse.json({ ok: true });
    }

    switch (outcome) {
      case 'draft_not_found':
        return NextResponse.json(
          { error: outcome },
          { status: 404 },
        );

      case 'free_listing_used':
      case 'listing_limit_reached':
        return NextResponse.json(
          { error: outcome },
          { status: 409 },
        );

      case 'subscription_required':
        return NextResponse.json(
          {
            error: outcome,
            redirect: `/plans?listingId=${id}`,
          },
          { status: 402 },
        );

      case 'invalid_mode':
        return NextResponse.json(
          { error: outcome },
          { status: 400 },
        );

      case 'user_not_found':
        return NextResponse.json(
          { error: outcome },
          { status: 404 },
        );

      default:
        console.error('Unexpected publishing result:', outcome);

        return NextResponse.json(
          { error: 'publish_failed' },
          { status: 500 },
        );
    }
  } catch (error) {
    console.error('Listing publishing failed:', error);

    return NextResponse.json(
      { error: 'publish_failed' },
      { status: 500 },
    );
  }
}
