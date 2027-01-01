import { desc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { adminAuditLog } from '@/db/schema';
import { getAdminActor } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const actor = await getAdminActor();
  if (!actor || actor.role !== 'superadmin') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const entries = await db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.createdAt)).limit(100);
  return NextResponse.json({ entries }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}
