import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const secret = process.env.GUARDIAN_CRON_SECRET;
  const auth = request.headers.get('authorization');
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const target = process.env.CHUOBASKET_URL || 'https://chuobasket.vercel.app';
  const started = Date.now();
  try {
    const response = await fetch(target, { method: 'GET', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(10000) });
    const result = { ok: response.status >= 200 && response.status < 400, target, status: response.status, latencyMs: Date.now() - started, checkedAt: new Date().toISOString() };
    console.log(JSON.stringify({ event: 'guardian.uptime_check', ...result }));
    return NextResponse.json(result, { status: result.ok ? 200 : 503 });
  } catch (error) {
    const result = { ok: false, target, error: error instanceof Error ? error.message : 'probe_failed', latencyMs: Date.now() - started, checkedAt: new Date().toISOString() };
    console.error(JSON.stringify({ event: 'guardian.uptime_check', ...result }));
    return NextResponse.json(result, { status: 503 });
  }
}
