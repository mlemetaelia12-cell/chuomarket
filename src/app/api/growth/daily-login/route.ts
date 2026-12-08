import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';

export async function POST() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Dar_es_Salaam',
  }).format(new Date());

  try {
    // One PostgreSQL statement keeps the daily claim atomic on Neon HTTP.
    // The neon-http Drizzle driver does not support db.transaction().
    const result = await db.execute(sql`
      WITH claimed AS (
        INSERT INTO daily_point_claims (user_id, claim_date)
        VALUES (${user.id}::uuid, ${date}::date)
        ON CONFLICT (user_id, claim_date) DO NOTHING
        RETURNING user_id
      ),
      point_event AS (
        INSERT INTO point_events (user_id, type, points, description)
        SELECT user_id, 'daily_login', 5, ${`Daily login ${date}`}
        FROM claimed
        RETURNING id
      ),
      updated AS (
        UPDATE users
        SET points = users.points + 5, updated_at = now()
        FROM claimed
        WHERE users.id = claimed.user_id
        RETURNING users.points
      )
      SELECT
        EXISTS (SELECT 1 FROM claimed) AS awarded,
        COALESCE((SELECT points FROM updated LIMIT 1), ${user.points})::int AS points,
        (SELECT count(*)::int FROM point_event) AS event_count
    `);

    const row = result.rows[0] as { awarded?: boolean; points?: number | string } | undefined;
    return NextResponse.json({
      awarded: Boolean(row?.awarded),
      ...(row?.awarded ? { awardedPoints: 5 } : {}),
      points: Number(row?.points ?? user.points),
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    console.error('Daily login reward could not be recorded.', { userId: user.id, error });
    return NextResponse.json({ error: 'daily_login_unavailable' }, { status: 503 });
  }
}
