
import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

import { db } from '@/db';
import { getAdminActor } from '@/lib/admin';
import { recordAdminAction } from '@/lib/audit';
import { enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create_ambassador'), userId: z.string().uuid() }),
  z.object({ action: z.literal('set_ambassador_status'), ambassadorId: z.string().uuid(), status: z.enum(['active', 'suspended']) }),
  z.object({ action: z.literal('set_reward'), rewardTsh: z.number().int().min(1).max(100_000_000) }),
  z.object({
    action: z.literal('set_referral_status'),
    attributionId: z.string().uuid(),
    status: z.enum(['pending', 'on_hold', 'rejected']),
    reviewNote: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal('record_payout'),
    ambassadorId: z.string().uuid(),
    amountTsh: z.number().int().min(1).max(100_000_000),
    paymentMethod: z.enum(['mpesa', 'tigopesa', 'airtelmoney', 'halopesa', 'bank', 'cash', 'other']),
    transactionReference: z.string().trim().min(3).max(120),
    note: z.string().trim().max(500).optional(),
    paidAt: z.string().datetime().optional(),
  }),
]);

export async function GET() {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  try {
    const [summaryResult, ambassadorsResult, referralsResult, payoutsResult, candidatesResult, settingsResult] = await Promise.all([
      db.execute(sql`
        SELECT
          (SELECT count(*)::int FROM referral_ambassadors) AS ambassadors,
          (SELECT count(*)::int FROM referral_attributions) AS referred_users,
          (SELECT count(*)::int FROM referral_attributions WHERE status = 'qualified') AS qualified_users,
          (SELECT count(*)::int FROM referral_attributions WHERE status = 'pending') AS pending_users,
          (SELECT count(*)::int FROM referral_attributions WHERE status = 'on_hold') AS on_hold_users,
          (SELECT COALESCE(sum(reward_tsh), 0)::int FROM referral_attributions WHERE status = 'qualified') AS earned_tsh,
          (SELECT COALESCE(sum(amount_tsh), 0)::int FROM referral_payouts) AS paid_tsh
      `),
      db.execute(sql`
        SELECT
          ambassador.id, ambassador.code, ambassador.status, ambassador.reward_tsh, ambassador.created_at,
          person.id AS user_id, person.username, person.whatsapp,
          count(attribution.id)::int AS total_referrals,
          count(attribution.id) FILTER (WHERE attribution.status = 'qualified')::int AS qualified_referrals,
          count(attribution.id) FILTER (WHERE attribution.status = 'pending')::int AS pending_referrals,
          count(attribution.id) FILTER (WHERE attribution.status = 'on_hold')::int AS on_hold_referrals,
          count(attribution.id) FILTER (WHERE attribution.status = 'rejected')::int AS rejected_referrals,
          COALESCE(sum(attribution.reward_tsh) FILTER (WHERE attribution.status = 'qualified'), 0)::int AS earned_tsh,
          COALESCE((SELECT sum(payout.amount_tsh) FROM referral_payouts payout WHERE payout.ambassador_id = ambassador.id), 0)::int AS paid_tsh,
          (COALESCE(sum(attribution.reward_tsh) FILTER (WHERE attribution.status = 'qualified'), 0)
            - COALESCE((SELECT sum(payout.amount_tsh) FROM referral_payouts payout WHERE payout.ambassador_id = ambassador.id), 0))::int AS balance_tsh
        FROM referral_ambassadors ambassador
        INNER JOIN users person ON person.id = ambassador.user_id
        LEFT JOIN referral_attributions attribution ON attribution.ambassador_id = ambassador.id
        GROUP BY ambassador.id, person.id
        ORDER BY ambassador.created_at DESC
        LIMIT 500
      `),
      db.execute(sql`
        SELECT attribution.id, attribution.status, attribution.reward_tsh, attribution.qualification_reason,
          attribution.review_note, attribution.reviewed_at, reviewer.username AS reviewed_by_username,
          attribution.attributed_at, attribution.qualified_at, person.id AS user_id, person.username, person.whatsapp,
          ambassador.id AS ambassador_id, ambassador.code AS ambassador_code,
          ambassador_person.username AS ambassador_username
        FROM referral_attributions attribution
        INNER JOIN users person ON person.id = attribution.referred_user_id
        INNER JOIN referral_ambassadors ambassador ON ambassador.id = attribution.ambassador_id
        INNER JOIN users ambassador_person ON ambassador_person.id = ambassador.user_id
        LEFT JOIN auth_users reviewer ON reviewer.id = attribution.reviewed_by
        ORDER BY attribution.attributed_at DESC LIMIT 500
      `),
      db.execute(sql`
        SELECT payout.id, payout.amount_tsh, payout.payment_method, payout.transaction_reference,
          payout.note, payout.paid_at, ambassador.code AS ambassador_code,
          person.username AS ambassador_username, payer.username AS recorded_by_username
        FROM referral_payouts payout
        INNER JOIN referral_ambassadors ambassador ON ambassador.id = payout.ambassador_id
        INNER JOIN users person ON person.id = ambassador.user_id
        LEFT JOIN auth_users payer ON payer.id = payout.recorded_by
        ORDER BY payout.paid_at DESC LIMIT 300
      `),
      db.execute(sql`
        SELECT person.id, person.username, person.whatsapp, person.created_at
        FROM users person
        WHERE person.role = 'user' AND person.banned = false
          AND NOT EXISTS (SELECT 1 FROM referral_ambassadors ambassador WHERE ambassador.user_id = person.id)
        ORDER BY person.created_at DESC LIMIT 250
      `),
      db.execute(sql`SELECT reward_tsh FROM referral_campaign_settings WHERE id = 1 LIMIT 1`),
    ]);

    const summary = summaryResult.rows[0] ?? {};
    const earned = Number(summary.earned_tsh ?? 0);
    const paid = Number(summary.paid_tsh ?? 0);
    return NextResponse.json({
      summary: {
        ambassadors: Number(summary.ambassadors ?? 0),
        referredUsers: Number(summary.referred_users ?? 0),
        qualifiedUsers: Number(summary.qualified_users ?? 0),
        pendingUsers: Number(summary.pending_users ?? 0),
        onHoldUsers: Number(summary.on_hold_users ?? 0),
        earnedTsh: earned, paidTsh: paid, outstandingTsh: earned - paid,
      },
      ambassadors: ambassadorsResult.rows, referrals: referralsResult.rows,
      payouts: payoutsResult.rows, candidates: candidatesResult.rows,
      settings: {
        rewardTsh: Number((settingsResult.rows[0] as { reward_tsh?: number | string } | undefined)?.reward_tsh ?? 500),
        unlimitedReferrals: true, automaticPayments: false,
      },
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    console.error('Referral management could not load.', error);
    return NextResponse.json({ error: 'referral_schema_unavailable' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!(await enforceRateLimit(request, 'admin-referrals', 60, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  try {
    if (parsed.data.action === 'create_ambassador') {
      const userId = parsed.data.userId;
      const existing = await db.execute(sql`SELECT id, code FROM referral_ambassadors WHERE user_id = ${userId}::uuid LIMIT 1`);
      if (existing.rows[0]) return NextResponse.json({ error: 'already_ambassador', ambassador: existing.rows[0] }, { status: 409 });

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const code = 'CB' + randomBytes(4).toString('hex').toUpperCase();
        const created = await db.execute(sql`
          INSERT INTO referral_ambassadors (user_id, code, status, reward_tsh, created_by)
          SELECT person.id, ${code}, 'active', settings.reward_tsh, ${actor.id}
          FROM users person
          CROSS JOIN referral_campaign_settings settings
          WHERE person.id = ${userId}::uuid AND person.role = 'user' AND person.banned = false
            AND settings.id = 1
          ON CONFLICT DO NOTHING
          RETURNING id, code, status, reward_tsh
        `);
        if (created.rows[0]) return NextResponse.json({ ok: true, ambassador: created.rows[0] });
      }
      return NextResponse.json({ error: 'ambassador_creation_failed' }, { status: 409 });
    }

    if (parsed.data.action === 'set_ambassador_status') {
      const updated = await db.execute(sql`
        UPDATE referral_ambassadors SET status = ${parsed.data.status}, updated_at = now()
        WHERE id = ${parsed.data.ambassadorId}::uuid RETURNING id, status
      `);
      if (!updated.rows[0]) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      return NextResponse.json({ ok: true, ambassador: updated.rows[0] });
    }

    if (parsed.data.action === 'set_reward') {
      const updated = await db.execute(sql`
        INSERT INTO referral_campaign_settings (id, reward_tsh, updated_by, updated_at)
        VALUES (1, ${parsed.data.rewardTsh}, ${actor.id}, now())
        ON CONFLICT (id) DO UPDATE
          SET reward_tsh = EXCLUDED.reward_tsh, updated_by = EXCLUDED.updated_by, updated_at = now()
        RETURNING reward_tsh
      `);
      await db.execute(sql`
        UPDATE referral_ambassadors SET reward_tsh = ${parsed.data.rewardTsh}, updated_at = now()
      `);
      return NextResponse.json({ ok: true, rewardTsh: Number((updated.rows[0] as { reward_tsh: number | string }).reward_tsh) });
    }

    if (parsed.data.action === 'set_referral_status') {
      const data = parsed.data;
      await recordAdminAction(actor, data.action, data);
      if (data.status !== 'pending' && !data.reviewNote?.trim()) {
        return NextResponse.json({ error: 'review_note_required' }, { status: 400 });
      }
      const updated = await db.execute(sql`
        UPDATE referral_attributions
        SET status = ${data.status},
            review_note = ${data.reviewNote?.trim() || null},
            reviewed_by = ${actor.id},
            reviewed_at = now(),
            updated_at = now()
        WHERE id = ${data.attributionId}::uuid
          AND status IN ('pending', 'on_hold', 'rejected')
        RETURNING id, referred_user_id, status
      `);
      const referral = updated.rows[0] as { id: string; referred_user_id: string; status: string } | undefined;
      if (!referral) return NextResponse.json({ error: 'referral_not_found_or_already_qualified' }, { status: 409 });

      // Reopening a held/rejected referral should not lose qualification events that
      // happened while it was under review. Re-check its actual marketplace activity.
      if (data.status === 'pending') {
        const eligibility = await db.execute(sql`
          SELECT chuobasket_cash_referral_qualifying_reason(${referral.referred_user_id}::uuid) AS reason
        `);
        const reason = (eligibility.rows[0] as { reason?: string | null } | undefined)?.reason;
        if (reason) {
          await db.execute(sql`
            SELECT chuobasket_qualify_cash_referral(${referral.referred_user_id}::uuid, ${reason}::varchar)
          `);
        }
      }
      const latest = await db.execute(sql`
        SELECT id, status, review_note, reviewed_at FROM referral_attributions WHERE id = ${data.attributionId}::uuid
      `);
      return NextResponse.json({ ok: true, referral: latest.rows[0] ?? referral });
    }

    const data = parsed.data;
    const payoutResult = await db.execute(sql`
      WITH locked AS MATERIALIZED (
        SELECT id FROM referral_ambassadors WHERE id = ${data.ambassadorId}::uuid FOR UPDATE
      ),
      balance AS (
        SELECT locked.id,
          (COALESCE((SELECT sum(attribution.reward_tsh) FROM referral_attributions attribution
            WHERE attribution.ambassador_id = locked.id AND attribution.status = 'qualified'), 0)
          - COALESCE((SELECT sum(payout.amount_tsh) FROM referral_payouts payout
            WHERE payout.ambassador_id = locked.id), 0))::int AS available_tsh
        FROM locked
      ),
      inserted AS (
        INSERT INTO referral_payouts (ambassador_id, amount_tsh, payment_method, transaction_reference, note, paid_at, recorded_by)
        SELECT balance.id, ${data.amountTsh}, ${data.paymentMethod}, ${data.transactionReference},
          ${data.note ?? null}, ${data.paidAt ? new Date(data.paidAt) : new Date()}, ${actor.id}
        FROM balance WHERE balance.available_tsh >= ${data.amountTsh}
        ON CONFLICT (transaction_reference) DO NOTHING
        RETURNING id
      )
      SELECT (SELECT available_tsh FROM balance) AS available_tsh,
        (SELECT id FROM inserted LIMIT 1) AS payout_id
    `);

    const row = payoutResult.rows[0] as { available_tsh?: number | string; payout_id?: string | null } | undefined;
    if (!row || row.available_tsh === undefined) return NextResponse.json({ error: 'ambassador_not_found' }, { status: 404 });
    if (row.payout_id) return NextResponse.json({ ok: true, payoutId: row.payout_id });
    if (Number(row.available_tsh) < data.amountTsh) {
      return NextResponse.json({ error: 'amount_exceeds_outstanding', availableTsh: Number(row.available_tsh) }, { status: 409 });
    }
    return NextResponse.json({ error: 'duplicate_transaction_reference' }, { status: 409 });
  } catch (error) {
    console.error('Referral admin action failed.', error);
    return NextResponse.json({ error: 'referral_action_failed' }, { status: 500 });
  }
}
