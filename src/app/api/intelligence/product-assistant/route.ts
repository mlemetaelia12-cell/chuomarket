import { NextResponse } from 'next/server';
import { z } from 'zod';

import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceRateLimit, enforceUserRateLimit } from '@/lib/rate-limit';
import {
  ChuoIntelligenceError,
  runChuoIntelligence,
  type ProductAssistantAction,
} from '@/lib/chuo-intelligence/engine';

export const dynamic = 'force-dynamic';

const categories = ['books', 'electronics', 'clothes', 'utensils', 'other'] as const;

const requestSchema = z.object({
  action: z.enum(['generate_listing', 'improve_title', 'improve_description', 'search_products']),
  title: z.string().trim().max(140).optional().default(''),
  description: z.string().trim().max(1500).optional().default(''),
  category: z.enum(categories).optional().default('other'),
  condition: z.enum(['new', 'like_new', 'used', 'refurbished']).optional().default('used'),
  priceTsh: z.number().int().min(0).max(1_000_000_000).nullable().optional().default(null),
  query: z.string().trim().max(240).optional().default(''),
  locale: z.enum(['en', 'sw']).optional().default('en'),
});

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > 8_000) return NextResponse.json({ error: 'request_too_large' }, { status: 413 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const data = parsed.data;
  let userId: string | null = null;

  if (data.action === 'search_products') {
    if (data.query.length < 3) return NextResponse.json({ error: 'search_query_too_short' }, { status: 400 });
    if (!(await enforceRateLimit(request, 'chuo-ai-search', 8, 60))) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    userId = (await requireMarketplaceUser())?.id ?? null;
  } else {
    if (
      (data.action === 'generate_listing' && !data.title && !data.description) ||
      (data.action === 'improve_title' && !data.title) ||
      (data.action === 'improve_description' && !data.title && !data.description)
    ) return NextResponse.json({ error: 'product_details_required' }, { status: 400 });

    const user = await requireMarketplaceUser();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (!(await hasAcceptedCurrentLegalTerms(user.id))) return NextResponse.json({ error: 'terms_required' }, { status: 428 });
    if (!(await enforceUserRateLimit(request, 'chuo-ai-listing', user.id, 20, 10, 60 * 60))) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    userId = user.id;
  }

  try {
    const result = await runChuoIntelligence({
      ...data,
      action: data.action as ProductAssistantAction,
      userId,
    });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof ChuoIntelligenceError) {
      return NextResponse.json({ error: error.code }, { status: error.status });
    }
    console.error('[chuo-intelligence] unexpected request failure');
    return NextResponse.json({ error: 'ai_unavailable' }, { status: 502 });
  }
}
