import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { authAccounts } from '@/db/schema';
import { auth } from '@/lib/auth';

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const accounts = await db
    .select({ providerId: authAccounts.providerId })
    .from(authAccounts)
    .where(eq(authAccounts.userId, session.user.id));

  const hasPassword = accounts.some((account) => account.providerId === 'credential');
  const hasGoogle = accounts.some((account) => account.providerId === 'google');

  return NextResponse.json({
    method: hasPassword ? 'password' : hasGoogle ? 'google' : 'unsupported',
  });
}
