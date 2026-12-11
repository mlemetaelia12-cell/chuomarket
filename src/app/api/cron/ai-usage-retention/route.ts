import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { aiUsageEvents } from '@/db/schema';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const result = await db.execute(sql`WITH deleted AS (DELETE FROM ai_usage_events WHERE created_at < now() - interval '90 days' RETURNING 1) SELECT count(*)::int AS deleted_count FROM deleted`);
  const deletedCount = Number((result.rows[0] as { deleted_count?: number } | undefined)?.deleted_count ?? 0);

  return NextResponse.json({
    success: true,
    retentionDays: 90,
    deletedCount,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
