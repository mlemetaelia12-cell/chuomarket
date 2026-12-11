import { desc, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { aiUsageEvents } from '@/db/schema';
import { getAdminActor } from '@/lib/admin';

export const dynamic = 'force-dynamic';
const timezone = 'Africa/Dar_es_Salaam';
const pageSize = 25;
const allowed = {
  provider: ['groq', 'openai'],
  status: ['success', 'error'],
  feature: ['generate_listing', 'improve_title', 'improve_description', 'search_products'],
};

const escapeSql = (value: string) => value.replace(/'/g, "''");

export async function GET(request: Request) {
  const actor = await getAdminActor();
  if (!actor || actor.role !== 'superadmin') return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const period = params.get('period') ?? '30d';
  if (!['24h', '7d', '30d'].includes(period)) return NextResponse.json({ error: 'invalid_period' }, { status: 400 });
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.get('page') ?? '1', 10) || 1));
  const provider = params.get('provider') ?? 'all';
  const status = params.get('status') ?? 'all';
  const feature = params.get('feature') ?? 'all';
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  if (provider !== 'all' && !allowed.provider.includes(provider)) return NextResponse.json({ error: 'invalid_provider' }, { status: 400 });
  if (status !== 'all' && !allowed.status.includes(status)) return NextResponse.json({ error: 'invalid_status' }, { status: 400 });
  if (feature !== 'all' && !allowed.feature.includes(feature)) return NextResponse.json({ error: 'invalid_feature' }, { status: 400 });

  const range = period === '24h' ? "now() - interval '24 hours'" : period === '7d' ? "now() - interval '7 days'" : "now() - interval '30 days'";
  const filters = ["created_at >= " + range];
  if (provider !== 'all') filters.push("provider = '" + escapeSql(provider) + "'");
  if (status !== 'all') filters.push("status = '" + escapeSql(status) + "'");
  if (feature !== 'all') filters.push("feature = '" + escapeSql(feature) + "'");
  if (search) {
    const term = "'%" + escapeSql(search) + "%'";
    filters.push("(provider ILIKE " + term + " OR model ILIKE " + term + " OR feature ILIKE " + term + " OR status ILIKE " + term + " OR coalesce(error_code, '') ILIKE " + term + " OR id::text ILIKE " + term + ")");
  }
  const where = filters.join(' AND ');
  const offset = (page - 1) * pageSize;

  const [summaryResult, seriesResult, providers, features, countResult, recent] = await Promise.all([
    db.execute(sql.raw("SELECT count(*)::int AS total_calls, count(*) FILTER (WHERE status = 'success')::int AS successful_calls, count(*) FILTER (WHERE status = 'error')::int AS failed_calls, coalesce(sum(total_tokens), 0)::bigint AS total_tokens, coalesce(round(avg(latency_ms))::int, 0) AS average_latency_ms, count(*) FILTER (WHERE created_at >= (date_trunc('day', now() AT TIME ZONE '" + timezone + "') AT TIME ZONE '" + timezone + "'))::int AS today_calls, count(*) FILTER (WHERE created_at >= (date_trunc('month', now() AT TIME ZONE '" + timezone + "') AT TIME ZONE '" + timezone + "'))::int AS month_calls FROM ai_usage_events WHERE created_at >= " + range)),
    period === '24h'
      ? db.execute(sql.raw("SELECT to_char(bucket, 'HH24:00') AS label, count(*)::int AS calls, count(*) FILTER (WHERE status = 'error')::int AS errors FROM (SELECT date_trunc('hour', created_at AT TIME ZONE '" + timezone + "') AS bucket, status FROM ai_usage_events WHERE created_at >= " + range + ") AS hourly_events GROUP BY bucket ORDER BY bucket"))
      : db.execute(sql.raw("SELECT to_char(bucket, 'DD Mon') AS label, count(*)::int AS calls, count(*) FILTER (WHERE status = 'error')::int AS errors FROM (SELECT date_trunc('day', created_at AT TIME ZONE '" + timezone + "') AS bucket, status FROM ai_usage_events WHERE created_at >= " + range + ") AS daily_events GROUP BY bucket ORDER BY bucket")),
    db.select({
      provider: aiUsageEvents.provider, model: aiUsageEvents.model,
      calls: sql<number>\`count(*)::int\`,
      errors: sql<number>\`count(*) FILTER (WHERE \${aiUsageEvents.status} = 'error')::int\`,
      tokens: sql<number>\`coalesce(sum(\${aiUsageEvents.totalTokens}), 0)::bigint\`,
    }).from(aiUsageEvents).where(sql\`\${aiUsageEvents.createdAt} >= \${sql.raw(range)}\`)
      .groupBy(aiUsageEvents.provider, aiUsageEvents.model).orderBy(desc(sql\`count(*)\`)),
    db.select({
      feature: aiUsageEvents.feature, calls: sql<number>\`count(*)::int\`,
      errors: sql<number>\`count(*) FILTER (WHERE \${aiUsageEvents.status} = 'error')::int\`,
    }).from(aiUsageEvents).where(sql\`\${aiUsageEvents.createdAt} >= \${sql.raw(range)}\`)
      .groupBy(aiUsageEvents.feature).orderBy(desc(sql\`count(*)\`)),
    db.execute(sql.raw("SELECT count(*)::int AS total FROM ai_usage_events WHERE " + where)),
    db.execute(sql.raw("SELECT id, provider, model, feature, status, input_tokens AS \"inputTokens\", output_tokens AS \"outputTokens\", total_tokens AS \"totalTokens\", latency_ms AS \"latencyMs\", error_code AS \"errorCode\", created_at AS \"createdAt\" FROM ai_usage_events WHERE " + where + " ORDER BY created_at DESC, id DESC LIMIT " + pageSize + " OFFSET " + offset)),
  ]);

  const summary = (summaryResult.rows[0] ?? {}) as Record<string, number | string>;
  const totalCount = Number((countResult.rows[0] as { total?: number } | undefined)?.total ?? 0);
  return NextResponse.json({
    period,
    recentPage: { page, pageSize, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / pageSize)) },
    activeModel: (process.env.AI_PROVIDER?.trim() || 'groq') === 'openai' ? process.env.OPENAI_MODEL?.trim() || 'Not configured' : process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
    configuration: { groq: Boolean(process.env.GROQ_API_KEY?.trim()), openai: Boolean(process.env.OPENAI_API_KEY?.trim() && process.env.OPENAI_MODEL?.trim()) },
    summary: {
      totalCalls: Number(summary.total_calls ?? 0), successfulCalls: Number(summary.successful_calls ?? 0),
      failedCalls: Number(summary.failed_calls ?? 0), totalTokens: Number(summary.total_tokens ?? 0),
      averageLatencyMs: Number(summary.average_latency_ms ?? 0), todayCalls: Number(summary.today_calls ?? 0),
      monthCalls: Number(summary.month_calls ?? 0),
    },
    series: seriesResult.rows.map((row) => ({ label: row.label, calls: Number(row.calls), errors: Number(row.errors) })),
    providers: providers.map((row) => ({ provider: row.provider, model: row.model, calls: Number(row.calls), errors: Number(row.errors), tokens: Number(row.tokens) })),
    features: features.map((row) => ({ feature: row.feature, calls: Number(row.calls), errors: Number(row.errors) })),
    // Full technical telemetry only. Prompts, generated content, secrets and user identifiers are never stored or returned.
    recent: recent.rows.map((row) => {
      const item = row as Record<string, unknown>;
      return { ...item, createdAt: new Date(item.createdAt as string).toISOString() };
    }),
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
