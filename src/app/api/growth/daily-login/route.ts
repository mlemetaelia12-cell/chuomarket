import { eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { dailyPointClaims, pointEvents, users } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export async function POST() {
  const user = await requireMarketplaceUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Dar_es_Salaam',
  }).format(new Date());

  const result = await db.transaction(async (tx) => {
    const [claim] = await tx
      .insert(dailyPointClaims)
      .values({ userId: user.id, claimDate: date })
      .onConflictDoNothing()
      .returning({ userId: dailyPointClaims.userId });

    if (!claim) return { awarded: false, points: user.points };

    await tx.insert(pointEvents).values({
      userId: user.id,
      type: 'daily_login',
      points: 5,
      description: `Daily login ${date}`,
    });

    const [updated] = await tx
      .update(users)
      .set({ points: sql`${users.points} + 5`, updatedAt: new Date() })
      .where(eq(users.id, user.id))
      .returning({ points: users.points });

    return {
      awarded: true,
      awardedPoints: 5,
      points: updated?.points ?? user.points + 5,
    };
  });

  return NextResponse.json(result);
}
