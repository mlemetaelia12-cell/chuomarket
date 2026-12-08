import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/db';
import { legalAcceptances } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/legal';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const acceptance = await db.query.legalAcceptances.findFirst({
      where: eq(legalAcceptances.userId, user.id),
      columns: { termsVersion: true, privacyVersion: true, acceptedAt: true },
    });

    const accepted = acceptance?.termsVersion === TERMS_VERSION
      && acceptance.privacyVersion === PRIVACY_VERSION;

    return NextResponse.json({
      accepted,
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
      acceptedAt: accepted ? acceptance?.acceptedAt ?? null : null,
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    console.error('Legal acceptance lookup failed.', { userId: user.id, error });
    return NextResponse.json({ error: 'legal_status_unavailable' }, { status: 503 });
  }
}

const acceptanceSchema = z.object({
  termsAccepted: z.literal(true),
  privacyAccepted: z.literal(true),
});

export async function POST(request: Request) {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = acceptanceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'both_documents_required' }, { status: 400 });
  }

  try {
    const now = new Date();
    const [row] = await db.insert(legalAcceptances).values({
      userId: user.id,
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
      acceptedAt: now,
      updatedAt: now,
    }).onConflictDoUpdate({
      target: legalAcceptances.userId,
      set: {
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
        acceptedAt: now,
        updatedAt: now,
      },
    }).returning({ acceptedAt: legalAcceptances.acceptedAt });

    return NextResponse.json({
      accepted: true,
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
      acceptedAt: row?.acceptedAt ?? now,
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    console.error('Legal acceptance could not be saved.', { userId: user.id, error });
    return NextResponse.json({ error: 'legal_acceptance_failed' }, { status: 503 });
  }
}
