import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { users, universities } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceRateLimit } from '@/lib/rate-limit';

const schema = z.object({ universityId: z.string().uuid() });

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json(
    { authenticated: true, universityId: user.universityId ?? null },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await enforceRateLimit(request, 'profile-university', 8, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_university' }, { status: 400 });
  const university = await db.query.universities.findFirst({
    where: eq(universities.id, parsed.data.universityId),
    columns: { id: true, active: true },
  });
  if (!university?.active) return NextResponse.json({ error: 'university_not_found' }, { status: 404 });
  await db.update(users).set({ universityId: university.id, updatedAt: new Date() }).where(eq(users.id, user.id));
  return NextResponse.json({ success: true });
}
