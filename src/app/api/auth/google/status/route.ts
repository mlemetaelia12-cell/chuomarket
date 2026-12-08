import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const enabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
    process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );

  return NextResponse.json(
    { enabled },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
