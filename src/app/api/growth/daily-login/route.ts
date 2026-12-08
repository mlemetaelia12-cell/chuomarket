import { eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { dailyPointClaims, pointEvents, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export async function POST() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Dar_es_Salaam',
  }).format(new Date());

  // One atomic SQL statement replaces an interactive transaction, which the
  // Neon HTTP driver does not support. The unique claim protects concurrent calls.
  const result = await db.execute(sql`
    WITH new_claim AS (
      INSERT INTO daily_point_claims (user_id, claim_date)
      VALUES (${user.id}, ${date}::date)
      ON CONFLICT (user_id, claim_date) DO NOTHING
      RETURNING user_id
    ),
    new_event AS (
      INSERT INTO point_events (user_id, type, points, description)
      SELECT user_id, 'daily_login'::point_event_type, 5, ${`Daily login ${date}`}
      FROM new_claim
      RETURNING user_id
    ),
    updated_user AS (
      UPDATE users
      SET points = points + 5, updated_at = now()
      WHERE id IN (SELECT user_id FROM new_event)
      RETURNING points
    )
    SELECT
      EXISTS (SELECT 1 FROM new_claim) AS awarded,
      (SELECT points FROM updated_user LIMIT 1) AS awarded_points
  `);

  const row = result.rows[0] as
    | { awarded: boolean; awarded_points: number | null }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: 'daily_login_failed' }, { status: 500 });
  }

  if (!row.awarded) {
    // Read the latest balance separately so simultaneous duplicate requests
    // do not return a stale points value from the session object.
    const [current] = await db
      .select({ points: users.points })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    return NextResponse.json({
      awarded: false,
      points: current?.points ?? user.points,
    });
  }

  return NextResponse.json({
    awarded: true,
    awardedPoints: 5,
    points: row.awarded_points ?? user.points + 5,
  });
}
