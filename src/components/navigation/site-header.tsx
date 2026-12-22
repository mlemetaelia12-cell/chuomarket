'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Check, ChevronDown, LoaderCircle, MapPin, Plus, Search, Sparkles, UserRound } from 'lucide-react';

import { universities } from '@/data/universities';
import { Link, usePathname, useRouter } from '@/i18n/navigation';

const primaryLinks = [
  { href: '/', label: 'Home' },
  { href: '/community', label: 'Community' },
  { href: '/reels', label: 'Reels' },
  { href: '/mine', label: 'Mine' },
  { href: '/me', label: 'Me' },
] as const;

const validCategories = ['books', 'electronics', 'clothes', 'utensils', 'other'];

type AssistResult = {
  searchQuery?: string;
  category?: string | null;
  minPriceTsh?: number | null;
  maxPriceTsh?: number | null;
  error?: string;
};

/**
 * Sticky campus-first navigation: logo, campus selector, unified search with an
 * integrated AI action, language toggle, sell CTA and profile.
 */
export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const searchParams = useSearchParams();
  const sw = locale === 'sw';

  const [campusOpen, setCampusOpen] = useState(false);
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const campusRef = useRef<HTMLDivElement>(null);

  const selectedUniversity = universities.find((item) => item.slug === searchParams.get('university'));

  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
  }, [searchParams]);

  useEffect(() => {
    if (!campusOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (campusRef.current && !campusRef.current.contains(event.target as Node)) setCampusOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [campusOpen]);

  function hrefWith(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    const search = params.toString();
    return search ? `/?${search}` : '/';
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    router.push(hrefWith({ q: query.trim() || null }));
  }

  async function runAiSearch() {
    if (busy || query.trim().length < 3) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/intelligence/product-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'search_products', query: query.trim(), locale }),
      });
      const result = (await response.json().catch(() => ({}))) as AssistResult;
      if (!response.ok || !result.searchQuery) {
        if (result.error === 'ai_not_configured') throw new Error('ai_not_configured');
        if (result.error === 'rate_limited' || result.error === 'ai_rate_limited') throw new Error('rate_limited');
        throw new Error('search_failed');
      }

      const params = new URLSearchParams();
      params.set('q', result.searchQuery);
      const category = result.category && validCategories.includes(result.category)
        ? result.category
        : searchParams.get('category');
      if (category) params.set('category', category);
      if (typeof result.minPriceTsh === 'number') params.set('min', String(result.minPriceTsh));
      if (typeof result.maxPriceTsh === 'number') params.set('max', String(result.maxPriceTsh));
      const university = searchParams.get('university');
      if (university) params.set('university', university);
      router.push(`/?${params.toString()}`);
    } catch (error) {
      const code = error instanceof Error ? error.message : 'search_failed';
      setNotice(
        code === 'ai_not_configured'
          ? sw ? 'Utafutaji wa AI haujawezeshwa bado.' : 'AI search is not configured yet.'
          : code === 'rate_limited'
            ? sw ? 'Kikomo cha AI kimefikiwa. Jaribu baadaye.' : 'AI search limit reached. Try later.'
            : sw ? 'AI imeshindwa. Jaribu tena.' : 'AI search failed. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  const searchField = (
    <form className="relative min-w-0 flex-1" onSubmit={submitSearch} role="search">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        aria-label={sw ? 'Tafuta bidhaa' : 'Search products'}
        className="h-10 w-full rounded-full border border-divider bg-canvas pl-10 pr-[104px] text-[13px] font-medium text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/15"
        onChange={(event) => setQuery(event.target.value)}
        placeholder={sw
          ? 'Tafuta laptop, vitabu, mchele au uliza AI...'
          : 'Search laptops, books, rice, or ask AI in Swahili/English...'}
        value={query}
      />
      <button
        className="absolute right-1 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1.5 rounded-full bg-brand-700 px-3 text-[11px] font-extrabold text-white transition hover:bg-brand-800 disabled:opacity-60"
        disabled={busy}
        onClick={() => void runAiSearch()}
        type="button"
      >
        {busy ? <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" /> : <Sparkles aria-hidden="true" className="size-3.5" />}
        {sw ? 'AI' : 'AI Search'}
      </button>
    </form>
  );

  const campusMenu = campusOpen && (
    <div
      className="absolute left-0 top-[calc(100%+8px)] z-[70] max-h-[60vh] w-64 overflow-y-auto rounded-2xl border border-divider bg-white p-1.5 shadow-xl shadow-slate-900/10"
      role="menu"
    >
      <Link
        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-ink transition hover:bg-canvas"
        href={hrefWith({ university: null })}
        onClick={() => setCampusOpen(false)}
        role="menuitem"
      >
        <span>{sw ? 'Vyuo vyote' : 'All Campuses'}</span>
        {!selectedUniversity && <Check aria-hidden="true" className="size-3.5 text-brand-700" />}
      </Link>
      <p className="px-2.5 pb-1 pt-2 text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
        {sw ? 'Chagua chuo' : 'Pick a campus'}
      </p>
      {universities.map((item) => (
        <Link
          className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-ink-muted transition hover:bg-canvas hover:text-ink"
          href={hrefWith({ university: item.slug })}
          key={item.id}
          onClick={() => setCampusOpen(false)}
          role="menuitem"
        >
          <span className="min-w-0 truncate">
            <span className="font-extrabold text-ink">{item.acronym}</span>
            <span className="ml-1.5 text-[10px] text-slate-400">{item.campus}</span>
          </span>
          {selectedUniversity?.id === item.id && <Check aria-hidden="true" className="size-3.5 text-brand-700" />}
        </Link>
      ))}
    </div>
  );

  const campusButton = (compact: boolean) => (
    <div className="relative" ref={campusRef}>
      <button
        aria-expanded={campusOpen}
        aria-haspopup="menu"
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-divider bg-white px-3 text-[11px] font-bold text-ink transition hover:border-brand-300 hover:bg-brand-100/50 ${compact ? 'max-w-[152px]' : ''}`}
        onClick={() => setCampusOpen((open) => !open)}
        type="button"
      >
        <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-brand-700" />
        <span className="truncate">
          {selectedUniversity ? selectedUniversity.acronym : sw ? 'Vyuo vyote' : 'All Campuses'}
        </span>
        <ChevronDown aria-hidden="true" className={`size-3.5 shrink-0 text-slate-400 transition ${campusOpen ? 'rotate-180' : ''}`} />
      </button>
      {campusMenu}
    </div>
  );

  const languageToggle = (
    <div aria-label={sw ? 'Lugha' : 'Language'} className="inline-flex h-9 items-center rounded-full border border-divider bg-white p-0.5" role="group">
      {(['en', 'sw'] as const).map((code) => (
        <button
          aria-pressed={locale === code}
          className={`h-8 rounded-full px-2.5 text-[10px] font-extrabold uppercase tracking-wide transition ${
            locale === code ? 'bg-ink text-white' : 'text-slate-500 hover:text-ink'
          }`}
          key={code}
          onClick={() => {
            if (code !== locale) router.replace(pathname, { locale: code, scroll: false });
          }}
          type="button"
        >
          {code}
        </button>
      ))}
    </div>
  );

  const sellButton = (label: string) => (
    <Link
      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand-700 px-3.5 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-brand-800"
      href="/sell"
    >
      <Plus aria-hidden="true" className="size-3.5" />
      {label}
    </Link>
  );

  const avatar = (
    <Link
      aria-label={sw ? 'Wasifu wangu' : 'My profile'}
      className="grid size-9 shrink-0 place-items-center rounded-full border border-divider bg-canvas text-slate-500 transition hover:text-brand-700"
      href="/me"
    >
      <UserRound aria-hidden="true" className="size-4" />
    </Link>
  );

  const links = (extra: string) => (
    <nav aria-label={sw ? 'Urambazaji mkuu' : 'Primary'} className={`items-center gap-1 ${extra}`}>
      {primaryLinks.map((item) => {
        const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        return (
          <Link
            aria-current={active ? 'page' : undefined}
            className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
              active ? 'bg-brand-100 text-brand-800' : 'text-ink-muted hover:bg-canvas hover:text-ink'
            }`}
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-divider bg-white/95 backdrop-blur-xl">
      {/* Mobile header — 54px, logo + campus switcher + sell. */}
      <div className="flex h-[54px] items-center gap-2 px-3 md:hidden">
        <Link aria-label="ChuoBasket home" className="flex min-w-0 items-center gap-1.5" href="/">
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-700 text-[13px] font-black text-white">C</span>
          <span className="truncate text-[15px] font-black tracking-tight text-brand-800">ChuoBasket</span>
        </Link>
        <div className="ml-auto">{campusButton(true)}</div>
        {sellButton(sw ? 'Uza' : 'Sell')}
      </div>
      <div className="px-3 pb-2.5 md:hidden">
        <div className="flex items-center gap-2">{searchField}</div>
        {notice && <p className="mt-1 px-1 text-[10px] font-semibold text-rose-600">{notice}</p>}
      </div>

      {/* Desktop header — 64px. */}
      <div className="mx-auto hidden h-16 w-full max-w-[1440px] items-center gap-3 px-6 md:flex lg:px-12">
        <Link aria-label="ChuoBasket home" className="flex shrink-0 items-center gap-2" href="/">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-xl bg-brand-700 text-sm font-black text-white">C</span>
          <span className="text-[17px] font-black tracking-tight text-brand-800">ChuoBasket</span>
        </Link>
        {campusButton(false)}
        <div className="hidden min-w-0 flex-1 lg:flex">{searchField}</div>
        {links('hidden xl:flex')}
        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          {languageToggle}
          {sellButton(sw ? 'Uza Bidhaa' : '+ Sell Item')}
          {avatar}
        </div>
      </div>
      <div className="mx-auto hidden w-full max-w-[1440px] items-center gap-3 border-t border-divider px-6 py-2 md:flex lg:hidden">
        <div className="flex min-w-0 flex-1">{searchField}</div>
        {links('flex')}
      </div>
      {notice && <p className="hidden px-6 pb-1 text-right text-[10px] font-semibold text-rose-600 md:block lg:px-12">{notice}</p>}
    </header>
  );
}
