import 'server-only';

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
};

const outputSchema = z.object({
  title: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().min(1).max(1800).optional(),
  searchQuery: z.string().trim().min(1).max(100).optional(),
  category: z.enum(categories).nullable().optional(),
  minPriceTsh: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  maxPriceTsh: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
});

export class ChuoIntelligenceError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = 'ChuoIntelligenceError';
  }
}

const commonRules = [
  'You are ChuoBasket Intelligence Engine, an assistant for a Tanzania-focused university marketplace.',
  'Return exactly one valid JSON object. Do not use markdown fences or any text outside JSON.',
  'Never invent product facts: brand, model, size, specifications, accessories, warranty, delivery, ownership, location or condition.',
  'Use only facts included in the supplied input. If details are missing, keep the copy general rather than guessing.',
  'Do not make claims that guarantee quality, authenticity, safety or seller trust.',
  'Keep the result concise, clear, honest and suitable for a student marketplace.',
].join(' ');

const taskRules: Record<ProductAssistantAction, string> = {
  generate_listing:
    'Create both a clear product title and a helpful product description. Preserve every supplied fact. The description should explain only the product details the seller actually supplied. The title must be at most 100 characters.',
  improve_title:
    'Rewrite only the product title so it is clear, searchable and concise. Preserve the product identity and all supplied factual details. Do not create new specifications.',
  improve_description:
    'Rewrite only the product description to be clear, readable and helpful. Preserve the meaning and facts. Do not invent specifications, promises or benefits.',
  search_products:
    'Interpret the user search in the context of products sold by university students in Tanzania. Return searchQuery as a short, contiguous product phrase likely to appear in a listing title or description (not a list of unrelated keywords). The marketplace contains Swahili and English text, so translate or retain terms as needed for matching. Return a category only when it is clear; otherwise set category to null. Extract explicit price bounds into minPriceTsh and/or maxPriceTsh in whole Tanzanian shillings. For example, under TSh 500,000 means maxPriceTsh 500000. Never invent a price limit; use null when none was stated.',
};

export async function runChuoIntelligence(input: ProductAssistantInput) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new ChuoIntelligenceError('ai_not_configured', 503);
  }

  const model = process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile';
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

  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: `${commonRules} ${taskRules[input.action]} Write all generated user-facing text in ${language}. For search, searchQuery may use the product term in the language most likely to match listings.`,
          },
          {
            role: 'user',
            content: JSON.stringify(requestData),
          },
        ],
        temperature: 0.35,
        max_completion_tokens: 700,
        response_format: { type: 'json_object' },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new ChuoIntelligenceError('ai_provider_unavailable', 502);
  }

  if (response.status === 429) {
    throw new ChuoIntelligenceError('ai_rate_limited', 429);
  }
  if (!response.ok) {
    throw new ChuoIntelligenceError('ai_provider_error', 502);
  }

  const payload = await response.json().catch(() => null) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  } | null;
  const content = payload?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new ChuoIntelligenceError('ai_empty_response', 502);
  }

  let raw: unknown;
  try {
    const start = content.indexOf('{');
    const end = content.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('invalid_json');
    raw = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new ChuoIntelligenceError('ai_invalid_response', 502);
  }

  const parsed = outputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ChuoIntelligenceError('ai_invalid_response', 502);
  }

  if (input.action === 'search_products' && !parsed.data.searchQuery) {
    throw new ChuoIntelligenceError('ai_invalid_response', 502);
  }
  if (
    input.action === 'generate_listing' &&
    (!parsed.data.title || !parsed.data.description)
  ) {
    throw new ChuoIntelligenceError('ai_invalid_response', 502);
  }
  if (input.action === 'improve_title' && !parsed.data.title) {
    throw new ChuoIntelligenceError('ai_invalid_response', 502);
  }
  if (input.action === 'improve_description' && !parsed.data.description) {
    throw new ChuoIntelligenceError('ai_invalid_response', 502);
  }

  return parsed.data;
}
