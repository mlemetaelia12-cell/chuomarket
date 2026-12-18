import 'server-only';

import { db } from '@/db';
import { aiUsageEvents } from '@/db/schema';
import { z } from 'zod';

const categories = ['books', 'electronics', 'clothes', 'utensils', 'other'] as const;

export type ProductAssistantAction =
  | 'generate_listing'
  | 'improve_title'
  | 'improve_description'
  | 'search_products';

export type ProductAssistantInput = {
  action: ProductAssistantAction;
  title: string;
  description: string;
  category: (typeof categories)[number];
  condition: 'new' | 'like_new' | 'used' | 'refurbished';
  priceTsh: number | null;
  query: string;
  locale: 'en' | 'sw';
  userId?: string | null;
};

const outputSchema = z.object({
  title: z.string().trim().min(1).max(140).nullable(),
  description: z.string().trim().min(1).max(1800).nullable(),
  searchQuery: z.string().trim().min(1).max(100).nullable(),
  category: z.enum(categories).nullable(),
  minPriceTsh: z.number().int().min(0).max(1_000_000_000).nullable(),
  maxPriceTsh: z.number().int().min(0).max(1_000_000_000).nullable(),
});

const outputJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description', 'searchQuery', 'category', 'minPriceTsh', 'maxPriceTsh'],
  properties: {
    title: { type: ['string', 'null'] },
    description: { type: ['string', 'null'] },
    searchQuery: { type: ['string', 'null'] },
    category: { anyOf: [{ type: 'string', enum: categories }, { type: 'null' }] },
    minPriceTsh: { type: ['integer', 'null'] },
    maxPriceTsh: { type: ['integer', 'null'] },
  },
};

export class ChuoIntelligenceError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
    this.name = 'ChuoIntelligenceError';
  }
}

type Provider = 'groq' | 'openai';

const commonRules = [
  'You are ChuoBasket Intelligence Engine, an assistant for a Tanzania-focused university marketplace.',
  'Return exactly one JSON object matching the response schema.',
  'Never invent product facts: brand, model, size, specifications, accessories, warranty, delivery, ownership, location or condition.',
  'Use only facts included in the supplied input. If details are missing, keep the copy general rather than guessing.',
  'Do not make claims that guarantee quality, authenticity, safety or seller trust.',
  'Keep the result concise, clear, honest and suitable for a student marketplace.',
].join(' ');

const taskRules: Record<ProductAssistantAction, string> = {
  generate_listing: 'Create both a clear product title and a helpful product description. Preserve every supplied fact. The description should explain only the product details the seller actually supplied. The title must be at most 100 characters.',
  improve_title: 'Rewrite only the product title so it is clear, searchable and concise. Preserve the product identity and all supplied factual details. Do not create new specifications.',
  improve_description: 'Rewrite only the product description to be clear, readable and helpful. Preserve the meaning and facts. Do not invent specifications, promises or benefits.',
  search_products: 'Interpret the user search in the context of products sold by university students in Tanzania. Return searchQuery as a short, contiguous product phrase likely to appear in a listing title or description. The marketplace contains Swahili and English text, so translate or retain terms as needed for matching. Return a category only when it is clear; otherwise set category to null. Extract explicit price bounds into minPriceTsh and/or maxPriceTsh in whole Tanzanian shillings. For example, under TSh 500,000 means maxPriceTsh 500000. Never invent a price limit; use null when none was stated.',
};

function resolveProvider() {
  const selected = (process.env.AI_PROVIDER?.trim().toLowerCase() || 'groq') as Provider;
  if (selected !== 'groq' && selected !== 'openai') {
    throw new ChuoIntelligenceError('ai_provider_not_supported', 503);
  }

  if (selected === 'groq') {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) throw new ChuoIntelligenceError('ai_not_configured', 503);
    return {
      provider: selected,
      apiKey,
      model: process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    };
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!apiKey || !model) throw new ChuoIntelligenceError('openai_not_configured', 503);
  return { provider: selected, apiKey, model, endpoint: 'https://api.openai.com/v1/chat/completions' };
}

async function saveUsage(input: {
  userId?: string | null;
  provider: Provider;
  model: string;
  feature: ProductAssistantAction;
  status: 'success' | 'error';
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  errorCode?: string | null;
}) {
  try {
    await db.insert(aiUsageEvents).values({
      userId: input.userId ?? null,
      provider: input.provider,
      model: input.model,
      feature: input.feature,
      status: input.status,
      inputTokens: input.inputTokens,
      outputTokens: input.outputTokens,
      totalTokens: input.totalTokens,
      latencyMs: input.latencyMs,
      errorCode: input.errorCode?.slice(0, 80) ?? null,
    });
  } catch {
    console.error('[chuo-intelligence] usage_event_write_failed');
  }
}

export async function runChuoIntelligence(input: ProductAssistantInput) {
  const config = resolveProvider();
  const language = input.locale === 'sw' ? 'Swahili' : 'English';
  const requestData = {
    action: input.action,
    requiredOutputLanguage: language,
    productTitle: input.title,
    productDescription: input.description,
    productCategory: input.category,
    productCondition: input.condition,
    priceTsh: input.priceTsh,
    naturalLanguageSearch: input.query,
  };

  const startedAt = Date.now();
  let recorded = false;
  let inputTokens = 0;
  let outputTokens = 0;
  let totalTokens = 0;
  const record = async (status: 'success' | 'error', errorCode?: string) => {
    if (recorded) return;
    recorded = true;
    await saveUsage({
      userId: input.userId,
      provider: config.provider,
      model: config.model,
      feature: input.action,
      status,
      inputTokens,
      outputTokens,
      totalTokens,
      latencyMs: Math.max(0, Date.now() - startedAt),
      errorCode: errorCode ?? null,
    });
  };

  try {
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: `${commonRules} ${taskRules[input.action]} Write all generated text in ${language}.` },
          { role: 'user', content: JSON.stringify(requestData) },
        ],
        max_completion_tokens: 900,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'chuo_product_assistant', strict: true, schema: outputJsonSchema },
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    });

    const payload = await response.json().catch(() => null) as {
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    } | null;

    inputTokens = Math.max(0, Number(payload?.usage?.prompt_tokens ?? 0));
    outputTokens = Math.max(0, Number(payload?.usage?.completion_tokens ?? 0));
    totalTokens = Math.max(0, Number(payload?.usage?.total_tokens ?? inputTokens + outputTokens));

    if (!response.ok) {
      if (response.status === 429) throw new ChuoIntelligenceError('ai_rate_limited', 429);
      throw new ChuoIntelligenceError('ai_provider_error', 502);
    }

    const content = payload?.choices?.[0]?.message?.content?.trim();
    if (!content) throw new ChuoIntelligenceError('ai_empty_response', 502);
    let raw: unknown;
    try {
      raw = JSON.parse(content);
    } catch {
      throw new ChuoIntelligenceError('ai_invalid_response', 502);
    }

    const parsed = outputSchema.safeParse(raw);
    if (!parsed.success) throw new ChuoIntelligenceError('ai_invalid_response', 502);
    if (input.action === 'search_products' && !parsed.data.searchQuery) throw new ChuoIntelligenceError('ai_invalid_response', 502);
    if (input.action === 'generate_listing' && (!parsed.data.title || !parsed.data.description)) throw new ChuoIntelligenceError('ai_invalid_response', 502);
    if (input.action === 'improve_title' && !parsed.data.title) throw new ChuoIntelligenceError('ai_invalid_response', 502);
    if (input.action === 'improve_description' && !parsed.data.description) throw new ChuoIntelligenceError('ai_invalid_response', 502);

    await record('success');
    return {
      title: parsed.data.title ?? undefined,
      description: parsed.data.description ?? undefined,
      searchQuery: parsed.data.searchQuery ?? undefined,
      category: parsed.data.category,
      minPriceTsh: parsed.data.minPriceTsh,
      maxPriceTsh: parsed.data.maxPriceTsh,
    };
  } catch (error) {
    const code = error instanceof ChuoIntelligenceError ? error.code : 'ai_provider_unavailable';
    await record('error', code);
    if (error instanceof ChuoIntelligenceError) throw error;
    throw new ChuoIntelligenceError('ai_provider_unavailable', 502);
  }
}
