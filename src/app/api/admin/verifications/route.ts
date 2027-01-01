import { and, asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { sellerVerifications, universities, users } from '@/db/schema';
import { getAdminActor } from '@/lib/admin';
import { recordAdminAction } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const schema = z.object({ id: z.string().uuid(), status: z.enum(['verified', 'rejected']), reviewerNote: z.string().trim().max(500).optional() });

export async function GET() {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const rows = await db.select({
    id: sellerVerifications.id,
    userId: users.id,
    username: users.username,
    university: universities.acronym,
    note: sellerVerifications.requestNote,
    status: sellerVerifications.status,
    createdAt: sellerVerifications.createdAt,
  }).from(sellerVerifications)
    .innerJoin(users, eq(sellerVerifications.userId, users.id))
    .leftJoin(universities, eq(users.universityId, universities.id))
    .where(eq(sellerVerifications.status, 'pending'))
    .orderBy(asc(sellerVerifications.createdAt))
    .limit(100);
  return NextResponse.json({ requests: rows }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function PATCH(request: Request) {
  const actor = await getAdminActor();
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const adminProfile = await db.query.users.findFirst({ where: eq(users.authUserId, actor.id) });
  if (!adminProfile) return NextResponse.json({ error: 'admin_profile_missing' }, { status: 409 });
  await recordAdminAction(actor, 'review_verification', { id: parsed.data.id, status: parsed.data.status });
  const [updated] = await db.update(sellerVerifications).set({
    status: parsed.data.status,
    reviewerNote: parsed.data.reviewerNote?.trim() || null,
    reviewerId: adminProfile.id,
    reviewedAt: new Date(),
    updatedAt: new Date(),
  }).where(and(eq(sellerVerifications.id, parsed.data.id), eq(sellerVerifications.status, 'pending')))
    .returning({ userId: sellerVerifications.userId, status: sellerVerifications.status });
  if (!updated) return NextResponse.json({ error: 'request_not_found' }, { status: 404 });
  return NextResponse.json({ ok: true, status: updated.status });
}
