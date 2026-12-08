import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { roommateRequests } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

const statusSchema = z.object({ status: z.enum(['active', 'closed']) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const { id } = await context.params;
  const parsed = statusSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_status' }, { status: 400 });
  const [updated] = await db.update(roommateRequests)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(and(eq(roommateRequests.id, id), eq(roommateRequests.ownerId, user.id)))
    .returning({ id: roommateRequests.id });
  return updated ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'not_found' }, { status: 404 });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const { id } = await context.params;
  const [deleted] = await db.delete(roommateRequests)
    .where(and(eq(roommateRequests.id, id), eq(roommateRequests.ownerId, user.id)))
    .returning({ id: roommateRequests.id });
  return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'not_found' }, { status: 404 });
}
