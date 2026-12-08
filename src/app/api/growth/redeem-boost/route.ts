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
    // Lock the listing and charge, boost, and record the redemption atomically.
    const result = await db.execute(sql`
      WITH target_listing AS MATERIALIZED (
        SELECT id
        FROM listings
        WHERE id = ${parsed.data.listingId}::uuid
          AND owner_id = ${user.id}::uuid
          AND status = 'published'
        FOR UPDATE
      ),
      charged_user AS (
        UPDATE users AS buyer
        SET points = buyer.points - 100,
            updated_at = now()
        WHERE buyer.id = ${user.id}::uuid
          AND buyer.points >= 100
          AND EXISTS (SELECT 1 FROM target_listing)
        RETURNING buyer.points
      ),
      boosted_listing AS (
        UPDATE listings AS listing
        SET boosted_at = now(),
            updated_at = now()
        WHERE listing.id = (SELECT id FROM target_listing)
          AND EXISTS (SELECT 1 FROM charged_user)
        RETURNING listing.id
      ),
      reward_event AS (
        INSERT INTO point_events (
          user_id, type, points, description, reference_id
        )
        SELECT
          ${user.id}::uuid,
          'redemption'::point_event_type,
          -100,
          'Redeemed 100 points for a free Boost',
          id
        FROM boosted_listing
        RETURNING id
      )
      SELECT
        CASE
          WHEN NOT EXISTS (SELECT 1 FROM target_listing) THEN 'listing_not_found'
          WHEN NOT EXISTS (SELECT 1 FROM charged_user) THEN 'insufficient_points'
          WHEN EXISTS (SELECT 1 FROM reward_event) THEN 'success'
          ELSE 'action_failed'
        END AS kind,
        (SELECT points FROM charged_user LIMIT 1) AS points
    `);

    const row = result.rows[0] as { kind: string; points: number | null } | undefined;
    if (!row) return NextResponse.json({ error: 'action_failed' }, { status: 503 });
    if (row.kind === 'listing_not_found') {
      return NextResponse.json({ error: 'listing_not_found' }, { status: 404 });
    }
    if (row.kind === 'insufficient_points') {
      return NextResponse.json({ error: 'insufficient_points' }, { status: 400 });
    }
    if (row.kind !== 'success') {
      return NextResponse.json({ error: 'action_failed' }, { status: 503 });
    }

    return NextResponse.json({ success: true, points: row.points ?? user.points - 100 });
  } catch (error) {
    console.error('Boost redemption query failed.', { userId: user.id, error });
    return NextResponse.json({ error: 'action_failed' }, { status: 503 });
  }
}
