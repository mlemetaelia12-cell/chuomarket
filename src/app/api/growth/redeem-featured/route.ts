import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

const schema = z.object({ listingId: z.string().uuid() });

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_listing' }, { status: 400 });

  try {
    // The listing lock, credit deduction, and two-day extension are one atomic
    // PostgreSQL statement, so the balance cannot be spent twice concurrently.
    const result = await db.execute(sql`
      WITH target_listing AS MATERIALIZED (
        SELECT id
        FROM listings
        WHERE id = ${parsed.data.listingId}::uuid
          AND owner_id = ${user.id}::uuid
          AND status = 'published'
        FOR UPDATE
      ),
      credited_user AS (
        UPDATE users AS seller
        SET featured_days_credit = seller.featured_days_credit - 2,
            updated_at = now()
        WHERE seller.id = ${user.id}::uuid
          AND seller.featured_days_credit >= 2
          AND EXISTS (SELECT 1 FROM target_listing)
        RETURNING seller.featured_days_credit
      ),
      updated_listing AS (
        UPDATE listings AS listing
        SET featured_until =
              GREATEST(COALESCE(listing.featured_until, now()), now()) + interval '2 days',
            updated_at = now()
        WHERE listing.id = (SELECT id FROM target_listing)
          AND EXISTS (SELECT 1 FROM credited_user)
        RETURNING listing.featured_until
      )
      SELECT
        CASE
          WHEN NOT EXISTS (SELECT 1 FROM target_listing) THEN 'listing_not_found'
          WHEN NOT EXISTS (SELECT 1 FROM credited_user) THEN 'insufficient_credit'
          WHEN EXISTS (SELECT 1 FROM updated_listing) THEN 'success'
          ELSE 'action_failed'
        END AS kind,
        (
          SELECT to_char(
            featured_until AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
          )
          FROM updated_listing
          LIMIT 1
        ) AS featured_until,
        (SELECT featured_days_credit FROM credited_user LIMIT 1) AS featured_days_credit
    `);

    const row = result.rows[0] as
      | { kind: string; featured_until: string | null; featured_days_credit: number | null }
      | undefined;

    if (!row) return NextResponse.json({ error: 'action_failed' }, { status: 503 });
    if (row.kind === 'listing_not_found') {
      return NextResponse.json({ error: 'listing_not_found' }, { status: 404 });
    }
    if (row.kind === 'insufficient_credit') {
      return NextResponse.json({ error: 'insufficient_featured_credit' }, { status: 400 });
    }
    if (row.kind !== 'success') {
      return NextResponse.json({ error: 'action_failed' }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      featuredUntil: row.featured_until,
      featuredDaysCredit: row.featured_days_credit,
    });
  } catch (error) {
    console.error('Featured redemption query failed.', { userId: user.id, error });
    return NextResponse.json({ error: 'action_failed' }, { status: 503 });
  }
}
