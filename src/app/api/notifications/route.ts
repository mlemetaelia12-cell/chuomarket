import { and, desc, eq, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { appNotifications } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export const dynamic = 'force-dynamic';
const updateSchema = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).refine((value) => Boolean(value.id) || value.all === true);

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const rows = await db.select({
    id: appNotifications.id,
    kind: appNotifications.kind,
    title: appNotifications.title,
    message: appNotifications.message,
    href: appNotifications.href,
    readAt: appNotifications.readAt,
    createdAt: appNotifications.createdAt,
  }).from(appNotifications)
    .where(eq(appNotifications.userId, user.id))
    .orderBy(desc(appNotifications.createdAt))
    .limit(80);
  return NextResponse.json({
    notifications: rows,
    unreadCount: rows.filter((row) => !row.readAt).length,
  }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

export async function PATCH(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const conditions = [eq(appNotifications.userId, user.id), isNull(appNotifications.readAt)];
  if (parsed.data.id) conditions.push(eq(appNotifications.id, parsed.data.id));
  await db.update(appNotifications).set({ readAt: new Date() }).where(and(...conditions));
  return NextResponse.json({ ok: true });
}
