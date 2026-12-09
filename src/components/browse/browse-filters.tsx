import { getLocale, getTranslations } from 'next-intl/server';
import { Search, SlidersHorizontal } from 'lucide-react';
import { universities } from '@/data/universities';

type Props = {
  search: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  sort: string;
  university: string;
};

const fieldClass =
  'min-w-0 w-full rounded-xl border border-divider bg-slate-50 px-3 py-2.5 text-xs font-medium text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/10';

export async function BrowseFilters({ search, category, minPrice, maxPrice, sort, university }: Props) {
  const [t, locale] = await Promise.all([getTranslations('Browse'), getLocale()]);
  const sw = locale === 'sw';
  const categories = ['books', 'electronics', 'clothes', 'utensils', 'other'];

  return (
    <form action="" className="rounded-2xl border border-divider bg-white p-2.5 shadow-sm sm:p-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label={t('searchPlaceholder')}
            className="min-h-11 w-full rounded-xl border border-divider bg-slate-50 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/10"
            defaultValue={search}
            name="q"
            placeholder={t('searchPlaceholder')}
          />
        </label>
        <button className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2" type="submit">
          <Search className="size-4" />
          {t('filter')}
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <label className="min-w-0">
          <span className="mb-1 block px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('universityFilter')}</span>
          <select aria-label={t('universityFilter')} className={fieldClass} defaultValue={university} name="university">
            <option value="">{t('allUniversities')}</option>
            {Array.from(new Set(universities.map((item) => item.region))).map((region) => (
              <optgroup key={region} label={region}>
                {universities.filter((item) => item.region === region).map((item) => (
                  <option key={item.id} value={item.slug}>{item.acronym} · {item.campus}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="mb-1 block px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('allCategories')}</span>
          <select aria-label={t('allCategories')} className={fieldClass} defaultValue={category} name="category">
            <option value="">{t('allCategories')}</option>
            {categories.map((key) => <option key={key} value={key}>{t(`categories.${key}`)}</option>)}
          </select>
        </label>
        <label className="min-w-0">
          <span className="mb-1 block px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('minPrice')}</span>
          <input aria-label={t('minPrice')} className={fieldClass} defaultValue={minPrice} min="0" name="min" placeholder="TSh" type="number" />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('maxPrice')}</span>
          <input aria-label={t('maxPrice')} className={fieldClass} defaultValue={maxPrice} min="0" name="max" placeholder="TSh" type="number" />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('sortBy')}</span>
          <select aria-label={t('sortBy')} className={fieldClass} defaultValue={sort} name="sort">
            <option value="recommended">{sw ? 'Kwa ajili yako' : 'For you'}</option>
            <option value="newest">{t('newest')}</option>
            <option value="price_asc">{t('priceLowHigh')}</option>
            <option value="price_desc">{t('priceHighLow')}</option>
          </select>
        </label>
      </div>
      <p className="mt-2 flex items-center gap-1.5 px-1 text-[9px] text-slate-400">
        <SlidersHorizontal className="size-3" />
        {t('filter')}
      </p>
    </form>
  );
}
