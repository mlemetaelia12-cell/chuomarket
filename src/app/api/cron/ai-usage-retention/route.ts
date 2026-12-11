import { lt, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { aiUsageEvents } from '@/db/schema';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const deleted = await db.delete(aiUsageEvents)
    .where(lt(aiUsageEvents.createdAt, sql`now() - interval '90 days')`)
    .returning({ id: aiUsageEvents.id });

  return NextResponse.json({
    success: true,
    retentionDays: 90,
    deletedCount: deleted.length,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
