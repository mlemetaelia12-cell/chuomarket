import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { roommateRequests } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { id } = await context.params;
  const [deleted] = await db.delete(roommateRequests)
    .where(and(eq(roommateRequests.id, id), eq(roommateRequests.ownerId, user.id)))
    .returning({ id: roommateRequests.id });
  return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'not_found' }, { status: 404 });
}
