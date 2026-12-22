'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react';

import { Link, useRouter } from '@/i18n/navigation';

type Props = {
  category: string;
  sort: string;
  minPrice: string;
  maxPrice: string;
  search: string;
  university: string;
};

const categories = [
  { key: '', en: 'All Finds', sw: 'Zote' },
  { key: 'electronics', en: 'Electronics', sw: 'Elektroniki' },
  { key: 'books', en: 'Books & Notes', sw: 'Vitabu na Madokezo' },
  { key: 'utensils', en: 'Hostel & Utensils', sw: 'Vyombo' },
  { key: 'clothes', en: 'Fashion & Shoes', sw: 'Nguo na Viatu' },
  { key: 'other', en: 'Food & Groceries', sw: 'Chakula' },
] as const;

const sortOptions = [
  { key: 'recommended', en: 'Recommended', sw: 'Inayopendekezwa' },
  { key: 'newest', en: 'Newest first', sw: 'Mpya kwanza' },
  { key: 'price_asc', en: 'Price: low to high', sw: 'Bei: chini juu' },
  { key: 'price_desc', en: 'Price: high to low', sw: 'Bei: juu chini' },
] as const;

/** Category pills, sort dropdown and a min/max price popover. */
export function MarketplaceToolbar({ category, sort, minPrice, maxPrice, search, university }: Props) {
  const router = useRouter();
  const locale = useLocale();
  const searchParams = useSearchParams();
  const sw = locale === 'sw';
  const [sortOpen, setSortOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [min, setMin] = useState(minPrice);
  const [max, setMax] = useState(maxPrice);
  const sortRef = useRef<HTMLDivElement>(null);
  const priceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMin(minPrice);
    setMax(maxPrice);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    if (!sortOpen && !priceOpen) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (sortRef.current?.contains(target) || priceRef.current?.contains(target)) return;
      setSortOpen(false);
      setPriceOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [sortOpen, priceOpen]);

  function hrefWith(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    params.delete('page');
    const query = params.toString();
    return query ? `/?${query}` : '/';
  }

  function applyPrice() {
    setPriceOpen(false);
    router.push(hrefWith({ min: min.trim() || null, max: max.trim() || null }));
  }

  const activeSort = sortOptions.find((option) => option.key === sort) ?? sortOptions[0];
  const priceActive = Boolean(minPrice || maxPrice);

  return (
    <div className="flex items-center gap-2">
      <div className="scrollbar-none -mx-1 flex flex-1 items-center gap-1.5 overflow-x-auto px-1 py-1">
        {categories.map((item) => {
          const active = category === item.key;
          return (
            <Link
              aria-current={active ? 'page' : undefined}
              className={`inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[11.5px] font-bold transition ${
                active
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-divider bg-white text-ink-muted hover:border-slate-300 hover:text-ink'
              }`}
              href={hrefWith({ category: item.key || null, q: search || null, university: university || null })}
              key={item.key || 'all'}
            >
              {sw ? item.sw : item.en}
            </Link>
          );
        })}
      </div>

      <div className="relative shrink-0" ref={sortRef}>
        <button
          aria-expanded={sortOpen}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-divider bg-white px-3 text-[11px] font-bold text-ink transition hover:border-slate-300"
          onClick={() => {
            setSortOpen((open) => !open);
            setPriceOpen(false);
          }}
          type="button"
        >
          <span className="hidden text-slate-400 sm:inline">{sw ? 'Panga' : 'Sort'}:</span>
          <span>{sw ? activeSort.sw : activeSort.en}</span>
          <ChevronDown aria-hidden="true" className={`size-3.5 text-slate-400 transition ${sortOpen ? 'rotate-180' : ''}`} />
        </button>
        {sortOpen && (
          <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-52 rounded-xl border border-divider bg-white p-1 shadow-xl shadow-slate-900/10" role="menu">
            {sortOptions.map((option) => (
              <Link
                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[11.5px] font-semibold text-ink-muted transition hover:bg-canvas hover:text-ink"
                href={hrefWith({ sort: option.key === 'recommended' ? null : option.key })}
                key={option.key}
                onClick={() => setSortOpen(false)}
                role="menuitem"
              >
                {sw ? option.sw : option.en}
                {sort === option.key && <Check aria-hidden="true" className="size-3.5 text-brand-700" />}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="relative shrink-0" ref={priceRef}>
        <button
          aria-expanded={priceOpen}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
            priceActive ? 'border-brand-700 bg-brand-100 text-brand-800' : 'border-divider bg-white text-ink hover:border-slate-300'
          }`}
          onClick={() => {
            setPriceOpen((open) => !open);
            setSortOpen(false);
          }}
          type="button"
        >
          <SlidersHorizontal aria-hidden="true" className="size-3.5" />
          <span className="hidden sm:inline">{sw ? 'Bei' : 'Price'}</span>
        </button>
        {priceOpen && (
          <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-64 rounded-xl border border-divider bg-white p-3 shadow-xl shadow-slate-900/10">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                {sw ? 'Kiasi cha TSh' : 'Price range (TSh)'}
              </p>
              {priceActive && (
                <button
                  aria-label={sw ? 'Ondoa kichujio' : 'Clear price filter'}
                  className="text-slate-400 transition hover:text-rose-500"
                  onClick={() => router.push(hrefWith({ min: null, max: null }))}
                  type="button"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                aria-label={sw ? 'Kiwango cha chini' : 'Minimum price'}
                className="h-9 w-full rounded-lg border border-divider bg-canvas px-2.5 text-[11.5px] font-semibold text-ink outline-none focus:border-brand-600 focus:bg-white"
                inputMode="numeric"
                onChange={(event) => setMin(event.target.value.replace(/[^0-9]/g, ''))}
                placeholder={sw ? 'Chini' : 'Min'}
                value={min}
              />
              <input
                aria-label={sw ? 'Kiwango cha juu' : 'Maximum price'}
                className="h-9 w-full rounded-lg border border-divider bg-canvas px-2.5 text-[11.5px] font-semibold text-ink outline-none focus:border-brand-600 focus:bg-white"
                inputMode="numeric"
                onChange={(event) => setMax(event.target.value.replace(/[^0-9]/g, ''))}
                placeholder={sw ? 'Juu' : 'Max'}
                value={max}
              />
            </div>
            <button
              className="mt-2.5 h-9 w-full rounded-lg bg-brand-700 text-[11.5px] font-extrabold text-white transition hover:bg-brand-800"
              onClick={applyPrice}
              type="button"
            >
              {sw ? 'Tumia bei' : 'Apply price'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
