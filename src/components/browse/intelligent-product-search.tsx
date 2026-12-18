'use client';

import { useState, type FormEvent } from 'react';
import { LoaderCircle, Search, Sparkles } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';

type Props = {
  category: string;
  locale: 'en' | 'sw';
  university: string;
};

type AssistResult = {
  searchQuery?: string;
  category?: string | null;
  minPriceTsh?: number | null;
  maxPriceTsh?: number | null;
  error?: string;
};

const validCategories = ['books', 'electronics', 'clothes', 'utensils', 'other'];

export function IntelligentProductSearch({ category, locale, university }: Props) {
  const router = useRouter();
  const isSwahili = locale === 'sw';
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || query.trim().length < 3) return;

    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/intelligence/product-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'search_products',
          query: query.trim(),
          locale,
        }),
      });
      const result = await response.json().catch(() => ({})) as AssistResult;
      if (!response.ok || !result.searchQuery) {
        if (result.error === 'rate_limited' || result.error === 'ai_rate_limited') {
          throw new Error('rate_limited');
        }
        if (result.error === 'ai_not_configured') {
          throw new Error('ai_not_configured');
        }
        throw new Error('search_failed');
      }

      const params = new URLSearchParams();
      params.set('q', result.searchQuery);
      const nextCategory = result.category && validCategories.includes(result.category)
        ? result.category
        : category;
      if (nextCategory) params.set('category', nextCategory);
      if (typeof result.minPriceTsh === 'number') params.set('min', String(result.minPriceTsh));
      if (typeof result.maxPriceTsh === 'number') params.set('max', String(result.maxPriceTsh));
      if (university) params.set('university', university);
      router.push(`/?${params.toString()}`);
    } catch (searchError) {
      const code = searchError instanceof Error ? searchError.message : 'search_failed';
      if (code === 'rate_limited') {
        setError(isSwahili ? 'Umefikia kikomo cha utafutaji wa AI. Jaribu tena baadaye.' : 'You have reached the AI search limit. Try again later.');
      } else if (code === 'ai_not_configured') {
        setError(isSwahili ? 'Utafutaji wa AI haujawezeshwa kwenye mazingira haya.' : 'AI search is not configured in this environment yet.');
      } else {
        setError(isSwahili ? 'AI imeshindwa kusaidia utafutaji. Jaribu tena.' : 'AI search could not help right now. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-fuchsia-50 p-3.5 shadow-sm sm:p-4">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm">
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-xs font-extrabold text-violet-950">
            ChuoBasket Intelligence Engine
          </h3>
          <p className="mt-1 text-[10px] leading-4 text-violet-900/75">
            {isSwahili
              ? 'Eleza unachohitaji kwa Kiswahili au Kiingereza. AI itakusaidia kuboresha utafutaji.'
              : 'Describe what you need in English or Swahili. AI will refine your marketplace search.'}
          </p>
        </div>
      </div>
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={submit}>
        <label className="min-w-0 flex-1">
          <span className="sr-only">{isSwahili ? 'Eleza bidhaa unayotafuta' : 'Describe the product you need'}</span>
          <input
            className="min-h-11 w-full rounded-xl border border-violet-100 bg-white px-3.5 text-sm text-ink outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-200"
            maxLength={240}
            minLength={3}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={isSwahili ? 'Mf. Nahitaji laptop kwa programming chini ya TSh 500,000' : 'e.g. I need a laptop for programming under TSh 500,000'}
            required
            value={query}
          />
        </label>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={busy || query.trim().length < 3}
          type="submit"
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
          {busy
            ? (isSwahili ? 'Inatafuta…' : 'Searching…')
            : (isSwahili ? 'Tafuta kwa AI' : 'Search with AI')}
        </button>
      </form>
      <p aria-live="polite" className="mt-2 min-h-4 text-[10px] font-medium text-violet-900/75">
        {error || (isSwahili ? 'Tumia maneno muhimu; usiweke taarifa binafsi.' : 'Use product details; do not enter personal information.')}
      </p>
    </section>
  );
}
