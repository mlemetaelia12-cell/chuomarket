import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { getAdminActor } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  let database = false;
  try {
    await db.execute(sql`select 1`);
    database = true;
  } catch {
    database = false;
  }

  const storageConfigured = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID
      && process.env.R2_ACCESS_KEY_ID
      && process.env.R2_SECRET_ACCESS_KEY
      && process.env.R2_PRIVATE_BUCKET_NAME,
  );
  const paymentsConfigured = Boolean(
    process.env.PESAPAL_CONSUMER_KEY && process.env.PESAPAL_CONSUMER_SECRET,
  );
  const checks = [
    { name: 'Application', status: 'ok', detail: 'Admin API is responding.' },
    { name: 'Database', status: database ? 'ok' : 'error', detail: database ? 'Database query succeeded.' : 'Database query failed.' },
    { name: 'Private file storage', status: storageConfigured ? 'configured' : 'warning', detail: storageConfigured ? 'Private storage credentials are configured.' : 'Private storage is missing one or more settings.' },
    { name: 'Payments', status: paymentsConfigured ? 'configured' : 'warning', detail: paymentsConfigured ? 'Payment credentials are configured.' : 'Payment credentials are not fully configured.' },
  ];
  const degraded = checks.some((check) => check.status === 'error' || check.status === 'warning');
  return NextResponse.json({
    status: database ? (degraded ? 'degraded' : 'healthy') : 'unhealthy',
    checkedAt: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    checks,
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
