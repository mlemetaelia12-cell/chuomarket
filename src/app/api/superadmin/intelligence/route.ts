import { desc, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { aiUsageEvents } from '@/db/schema';
import { getAdminActor } from '@/lib/admin';

export const dynamic = 'force-dynamic';

const timezone = 'Africa/Dar_es_Salaam';

export async function GET(request: Request) {
  const actor = await getAdminActor();
  if (!actor || actor.role !== 'superadmin') return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const period = new URL(request.url).searchParams.get('period') ?? '30d';
  if (!['24h', '7d', '30d'].includes(period)) return NextResponse.json({ error: 'invalid_period' }, { status: 400 });

  const range = period === '24h'
    ? sql`now() - interval '24 hours'`
    : period === '7d'
      ? sql`now() - interval '7 days'`
      : sql`now() - interval '30 days'`;

  const [summaryResult, seriesResult, providers, features, recent] = await Promise.all([
    db.execute(sql`
      SELECT
        count(*)::int AS total_calls,
        count(*) FILTER (WHERE status = 'success')::int AS successful_calls,
        count(*) FILTER (WHERE status = 'error')::int AS failed_calls,
        coalesce(sum(total_tokens), 0)::bigint AS total_tokens,
        coalesce(round(avg(latency_ms))::int, 0) AS average_latency_ms,
        count(*) FILTER (WHERE created_at >= (date_trunc('day', now() AT TIME ZONE ${timezone}) AT TIME ZONE ${timezone}))::int AS today_calls,
        count(*) FILTER (WHERE created_at >= (date_trunc('month', now() AT TIME ZONE ${timezone}) AT TIME ZONE ${timezone}))::int AS month_calls
      FROM ai_usage_events WHERE created_at >= ${range}
    `),
    period === '24h'
      ? db.execute(sql`
          SELECT to_char(bucket, 'HH24:00') AS label,
            count(*)::int AS calls, count(*) FILTER (WHERE status = 'error')::int AS errors
          FROM (
            SELECT date_trunc('hour', created_at AT TIME ZONE ${timezone}) AS bucket, status
            FROM ai_usage_events
            WHERE created_at >= ${range}
          ) AS hourly_events
          GROUP BY bucket
          ORDER BY bucket
        `)
      : db.execute(sql`
          SELECT to_char(bucket, 'DD Mon') AS label,
            count(*)::int AS calls, count(*) FILTER (WHERE status = 'error')::int AS errors
          FROM (
            SELECT date_trunc('day', created_at AT TIME ZONE ${timezone}) AS bucket, status
            FROM ai_usage_events
            WHERE created_at >= ${range}
          ) AS daily_events
          GROUP BY bucket
          ORDER BY bucket
        `),
    db.select({
      provider: aiUsageEvents.provider, model: aiUsageEvents.model,
      calls: sql<number>`count(*)::int`,
      errors: sql<number>`count(*) FILTER (WHERE ${aiUsageEvents.status} = 'error')::int`,
      tokens: sql<number>`coalesce(sum(${aiUsageEvents.totalTokens}), 0)::bigint`,
    }).from(aiUsageEvents).where(sql`${aiUsageEvents.createdAt} >= ${range}`)
      .groupBy(aiUsageEvents.provider, aiUsageEvents.model).orderBy(desc(sql`count(*)`)),
    db.select({
      feature: aiUsageEvents.feature, calls: sql<number>`count(*)::int`,
      errors: sql<number>`count(*) FILTER (WHERE ${aiUsageEvents.status} = 'error')::int`,
    }).from(aiUsageEvents).where(sql`${aiUsageEvents.createdAt} >= ${range}`)
      .groupBy(aiUsageEvents.feature).orderBy(desc(sql`count(*)`)),
    db.select({
      id: aiUsageEvents.id, provider: aiUsageEvents.provider, model: aiUsageEvents.model,
      feature: aiUsageEvents.feature, status: aiUsageEvents.status,
      inputTokens: aiUsageEvents.inputTokens, outputTokens: aiUsageEvents.outputTokens,
      totalTokens: aiUsageEvents.totalTokens, latencyMs: aiUsageEvents.latencyMs,
      errorCode: aiUsageEvents.errorCode, createdAt: aiUsageEvents.createdAt,
    }).from(aiUsageEvents).orderBy(desc(aiUsageEvents.createdAt)).limit(25),
  ]);

  const summary = (summaryResult.rows[0] ?? {}) as Record<string, number | string>;
  return NextResponse.json({
    period,
    provider: process.env.AI_PROVIDER?.trim() || 'groq',
    activeModel: (process.env.AI_PROVIDER?.trim() || 'groq') === 'openai'
      ? process.env.OPENAI_MODEL?.trim() || 'Not configured'
      : process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
    configuration: {
      groq: Boolean(process.env.GROQ_API_KEY?.trim()),
      openai: Boolean(process.env.OPENAI_API_KEY?.trim() && process.env.OPENAI_MODEL?.trim()),
    },
    summary: {
      totalCalls: Number(summary.total_calls ?? 0),
      successfulCalls: Number(summary.successful_calls ?? 0),
      failedCalls: Number(summary.failed_calls ?? 0),
      totalTokens: Number(summary.total_tokens ?? 0),
      averageLatencyMs: Number(summary.average_latency_ms ?? 0),
      todayCalls: Number(summary.today_calls ?? 0),
      monthCalls: Number(summary.month_calls ?? 0),
    },
    series: seriesResult.rows.map((row) => ({
      label: row.label, calls: Number(row.calls), errors: Number(row.errors),
    })),
    providers: providers.map((row) => ({
      provider: row.provider, model: row.model, calls: Number(row.calls),
      errors: Number(row.errors), tokens: Number(row.tokens),
    })),
    features: features.map((row) => ({
      feature: row.feature, calls: Number(row.calls), errors: Number(row.errors),
    })),
    recent: recent.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
