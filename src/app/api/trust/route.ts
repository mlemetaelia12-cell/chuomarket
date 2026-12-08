import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { sellerVerifications, universities, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';
const schema = z.object({ note: z.string().trim().max(500).optional() });

export async function GET() {
  const user = await requireMarketplaceUser();
  const [verifiedSellers, ownRequest] = await Promise.all([
    db.select({
      username: users.username,
      university: universities.acronym,
      verifiedAt: sellerVerifications.reviewedAt,
    }).from(sellerVerifications)
      .innerJoin(users, eq(sellerVerifications.userId, users.id))
      .leftJoin(universities, eq(users.universityId, universities.id))
      .where(eq(sellerVerifications.status, 'verified'))
      .orderBy(desc(sellerVerifications.reviewedAt))
      .limit(50),
    user ? db.query.sellerVerifications.findFirst({ where: eq(sellerVerifications.userId, user.id) }) : Promise.resolve(null),
  ]);
  return NextResponse.json({
    verifiedSellers,
    ownRequest: ownRequest ? { status: ownRequest.status, requestNote: ownRequest.requestNote, reviewedAt: ownRequest.reviewedAt } : null,
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const now = new Date();
  const [row] = await db.insert(sellerVerifications).values({
    userId: user.id,
    status: 'pending',
    requestNote: parsed.data.note?.trim() || null,
  }).onConflictDoUpdate({
    target: sellerVerifications.userId,
    set: { status: 'pending', requestNote: parsed.data.note?.trim() || null, reviewerId: null, reviewedAt: null, updatedAt: now },
  }).returning({ id: sellerVerifications.id, status: sellerVerifications.status });
  return NextResponse.json({ request: row }, { status: 201 });
}
