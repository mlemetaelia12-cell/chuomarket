import { and, desc, eq, gt, isNotNull, isNull, ilike, lte, or, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { campusAlerts } from '@/db/schema';
import { getAdminActor } from '@/lib/admin';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';

const schema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(20).max(3000),
  category: z.enum(['academic_deadline', 'registration', 'examinations', 'scholarships', 'events', 'announcements', 'lost_found']),
  university: z.string().trim().max(160).optional().nullable(),
  campus: z.string().trim().max(160).optional().nullable(),
  trustLabel: z.enum(['community', 'unverified', 'official']).optional(),
  sourceName: z.string().trim().max(180).optional().nullable(),
  sourceUrl: z.string().url().max(1000).refine((value) => new URL(value).protocol === 'https:', 'HTTPS is required').optional().nullable(),
  expiresAt: z.string().datetime(),
});

export async function GET(request: Request) {
  const now = new Date();
  // A feed read also purges any expired alerts immediately; the daily cron
  // remains a backstop when nobody opens the alerts page.
  await db.delete(campusAlerts).where(and(isNotNull(campusAlerts.expiresAt), lte(campusAlerts.expiresAt, now)));
  const params = new URL(request.url).searchParams;
  const search = (params.get('q') ?? '').trim().slice(0, 100);
  const campus = (params.get('campus') ?? '').trim().slice(0, 160);
  const conditions = [eq(campusAlerts.status, 'published'), or(isNull(campusAlerts.expiresAt), gt(campusAlerts.expiresAt, new Date()))!, sql`${campusAlerts.publishedAt} IS NOT NULL`];
  if (campus) conditions.push(or(isNull(campusAlerts.campus), eq(campusAlerts.campus, campus))!);
  if (search) conditions.push(or(ilike(campusAlerts.title, `%${search}%`), ilike(campusAlerts.description, `%${search}%`))!);
  const rows = await db.query.campusAlerts.findMany({ where: and(...conditions), orderBy: [desc(sql`CASE WHEN ${campusAlerts.trustLabel} = 'official' THEN 2 WHEN ${campusAlerts.trustLabel} = 'community' THEN 1 ELSE 0 END`), desc(campusAlerts.publishedAt)], limit: 80, with: { publisher: { columns: { username: true } } } });
  return NextResponse.json({ alerts: rows }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } });
}

export async function POST(request: Request) {
  if (!(await enforceRateLimit(request, 'campus-alert-create', 5, 3600))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(await hasAcceptedCurrentLegalTerms(user.id))) {
    return NextResponse.json({ error: 'terms_required' }, { status: 428 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_alert', issues: parsed.error.flatten() }, { status: 400 });
  const admin = await getAdminActor();
  const requestedTrust = parsed.data.trustLabel ?? 'community';
  if (requestedTrust === 'official' && !admin) return NextResponse.json({ error: 'official_permission_required' }, { status: 403 });
  if (requestedTrust === 'official' && !parsed.data.sourceName && !parsed.data.sourceUrl) return NextResponse.json({ error: 'official_source_required' }, { status: 400 });
  const now = new Date();
  const expiresAt = new Date(parsed.data.expiresAt);
  const maximumExpiry = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  if (expiresAt <= now || expiresAt > maximumExpiry) {
    return NextResponse.json({ error: 'expiry_out_of_range' }, { status: 400 });
  }
  const [created] = await db.insert(campusAlerts).values({
    publisherId: user.id, title: parsed.data.title, description: parsed.data.description,
    category: parsed.data.category, university: parsed.data.university || null, campus: parsed.data.campus || null,
    trustLabel: requestedTrust, sourceName: parsed.data.sourceName || null, sourceUrl: parsed.data.sourceUrl || null,
    publishedAt: new Date(), expiresAt, status: 'published',
  }).returning({ id: campusAlerts.id });
  return NextResponse.json({ id: created.id }, { status: 201 });
}
