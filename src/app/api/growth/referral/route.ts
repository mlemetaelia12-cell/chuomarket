
import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

const schema = z.object({
  ref: z.string().trim().min(3).max(32).regex(/^[a-z0-9_]+$/i),
});

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_referral' }, { status: 400 });
  const referralCode = parsed.data.ref.toUpperCase();

  // Cash ambassador codes are independent from the legacy points/featured-days
  // referral program. Existing usernames and point rewards keep their old behavior.
  if (referralCode.startsWith('CB')) {
    try {
      const result = await db.execute(sql`
        WITH eligible AS (
          SELECT ambassador.id AS ambassador_id
          FROM referral_ambassadors ambassador
          INNER JOIN users newcomer ON newcomer.id = ${user.id}::uuid
          WHERE ambassador.code = ${referralCode}
            AND ambassador.status = 'active'
            AND ambassador.user_id <> newcomer.id
            AND newcomer.role = 'user'
            AND newcomer.banned = false
            AND newcomer.referred_by IS NULL
            AND newcomer.created_at >= now() - interval '48 hours'
        ),
        inserted AS (
          INSERT INTO referral_attributions (ambassador_id, referred_user_id, status)
          SELECT ambassador_id, ${user.id}::uuid, 'pending'
          FROM eligible
          ON CONFLICT (referred_user_id) DO NOTHING
          RETURNING id
        )
        SELECT EXISTS (SELECT 1 FROM eligible) AS eligible,
               EXISTS (SELECT 1 FROM inserted) AS claimed
      `);
      const row = result.rows[0] as { eligible?: boolean; claimed?: boolean } | undefined;
      return NextResponse.json({
        claimed: Boolean(row?.claimed), kind: 'cash_referral',
        reason: row?.eligible ? (row.claimed ? 'attributed' : 'already_attributed') : 'not_eligible',
      });
    } catch (error) {
      console.error('Cash referral attribution failed.', { userId: user.id, error });
      return NextResponse.json({ error: 'referral_unavailable' }, { status: 503 });
    }
  }

  try {
    // Legacy point/featured-day referral behavior is deliberately preserved.
    const result = await db.execute(sql`
      WITH auth_window AS MATERIALIZED (
        SELECT newcomer.id, newcomer.username, newcomer.referred_by, auth_user.created_at
        FROM users AS newcomer
        INNER JOIN auth_users AS auth_user ON auth_user.id = newcomer.auth_user_id
        WHERE newcomer.id = ${user.id}::uuid
      ),
      candidate AS MATERIALIZED (
        SELECT referrer.id AS referrer_id
        FROM users AS referrer
        CROSS JOIN auth_window AS newcomer
        WHERE lower(referrer.username) = lower(${parsed.data.ref})
          AND referrer.id <> newcomer.id
          AND newcomer.referred_by IS NULL
          AND newcomer.created_at >= now() - interval '24 hours'
        LIMIT 1
      ),
      claimed_referral AS (
        UPDATE users AS newcomer
        SET referred_by = candidate.referrer_id, updated_at = now()
        FROM candidate
        WHERE newcomer.id = ${user.id}::uuid AND newcomer.referred_by IS NULL
        RETURNING newcomer.id AS newcomer_id, newcomer.username, candidate.referrer_id
      ),
      reward_event AS (
        INSERT INTO point_events (user_id, type, points, description, reference_id, metadata)
        SELECT referrer_id, 'referral'::point_event_type, 0,
          'Referral reward: 2 Featured days for @' || username,
          newcomer_id, jsonb_build_object('featuredDays', 2)
        FROM claimed_referral RETURNING user_id
      ),
      reward_credit AS (
        UPDATE users AS referrer
        SET featured_days_credit = referrer.featured_days_credit + 2, updated_at = now()
        FROM reward_event WHERE referrer.id = reward_event.user_id
        RETURNING referrer.id
      )
      SELECT CASE
        WHEN NOT EXISTS (SELECT 1 FROM auth_window WHERE created_at >= now() - interval '24 hours') THEN 'signup_window_expired'
        WHEN EXISTS (SELECT 1 FROM claimed_referral) THEN 'claimed'
        ELSE 'not_claimed'
      END AS status
    `);

    const row = result.rows[0] as { status: string } | undefined;
    if (!row) return NextResponse.json({ error: 'referral_failed' }, { status: 503 });
    if (row.status === 'signup_window_expired') return NextResponse.json({ claimed: false, reason: 'signup_window_expired' });
    return NextResponse.json({ claimed: row.status === 'claimed' });
  } catch (error) {
    console.error('Referral reward could not be recorded.', { userId: user.id, error });
    return NextResponse.json({ error: 'referral_unavailable' }, { status: 503 });
  }
}
