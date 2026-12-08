import 'server-only';

import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { legalAcceptances } from '@/db/schema';

export const TERMS_VERSION = '2026-12-08.1';
export const PRIVACY_VERSION = '2026-12-08.1';

export async function hasAcceptedCurrentLegalTerms(userId: string): Promise<boolean> {
  const acceptance = await db.query.legalAcceptances.findFirst({
    where: and(
      eq(legalAcceptances.userId, userId),
      eq(legalAcceptances.termsVersion, TERMS_VERSION),
      eq(legalAcceptances.privacyVersion, PRIVACY_VERSION),
    ),
    columns: { id: true },
  });

  return Boolean(acceptance);
}
