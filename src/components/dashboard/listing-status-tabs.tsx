'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Eye,
  ImageIcon,
  MessageCircle,
  Package,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

import { ListingActions } from '@/components/listings/listing-actions';
import { ListingPromotionActions } from '@/components/dashboard/listing-promotion-actions';
import { PriceDropControl } from '@/components/dashboard/price-drop-control';

type ListingItem = {
  id: string;
  title: string;
  priceTsh: number;
  status: 'draft' | 'published' | 'sold' | 'hidden';
  imageUrl: string | null;
  views: number;
  whatsappClicks: number;
  featured: boolean;
  featuredUntilLabel: string | null;
  boostedAtLabel: string | null;
};

type Tab = 'all' | 'published' | 'draft' | 'sold' | 'hidden';
const tabs: Tab[] = ['all', 'published', 'draft', 'sold', 'hidden'];

const statusStyles: Record<ListingItem['status'], string> = {
  published: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  draft: 'border-amber-200 bg-amber-50 text-amber-700',
  sold: 'border-violet/20 bg-violet/10 text-violet',
  hidden: 'border-slate-200 bg-slate-100 text-slate-600',
};

export function ListingStatusTabs({ items }: { items: ListingItem[] }) {
  const t = useTranslations('Dashboard');
  const l = useTranslations('Listings');
  const [tab, setTab] = useState<Tab>('all');
  const visible = useMemo(
    () => (tab === 'all' ? items : items.filter((item) => item.status === tab)),
    [items, tab],
  );

  function countFor(value: Tab) {
    return value === 'all' ? items.length : items.filter((item) => item.status === value).length;
  }

  return (
    <section className="space-y-4">
      <div aria-label={t('statusTabs')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none" role="tablist">
        {tabs.map((value) => {
          const active = tab === value;
          return (
            <button
              aria-controls="listing-tab-panel"
              aria-selected={active}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[10px] font-extrabold transition sm:text-xs ${active ? 'border-brand-950 bg-brand-950 text-white shadow-md' : 'border-divider bg-white text-slate-500 hover:border-brand-300 hover:text-brand-700'}`}
              id={`listing-tab-${value}`}
              key={value}
              onClick={() => setTab(value)}
              role="tab"
              type="button"
            >
              {t(`tabs.${value}`)}
              <span className={`flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[9px] tabular-nums ${active ? 'bg-lime text-brand-950' : 'bg-slate-100 text-slate-500'}`}>{countFor(value)}</span>
            </button>
          );
        })}
      </div>

      <div aria-labelledby={`listing-tab-${tab}`} className="min-w-0" id="listing-tab-panel" role="tabpanel" tabIndex={0}>
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-divider bg-white px-6 py-12 text-center shadow-sm">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Package className="size-6" /></span>
            <p className="mt-4 text-xs font-semibold text-slate-500">{t('emptyTab')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-3 xl:grid-cols-4">
            {visible.map((item) => (
              <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-divider bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/10" key={item.id}>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-slate-50 to-slate-100">
                  {item.imageUrl ? (
                    <Image alt={item.title} className="object-cover transition duration-700 group-hover:scale-105" fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" src={item.imageUrl} unoptimized />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400"><ImageIcon className="size-8" strokeWidth={1.5} /><span className="text-[9px] font-bold uppercase tracking-wider">No image</span></div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/35 to-transparent" />
                  <span className={`absolute left-2 top-2 rounded-full border px-2 py-1 text-[8px] font-extrabold shadow-sm ${statusStyles[item.status]}`}>{l(`status.${item.status}`)}</span>
                  {item.featured && <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-300 px-2 py-1 text-[8px] font-extrabold text-amber-950"><Sparkles className="size-3" />Featured</span>}
                  <span className="absolute bottom-2 left-2 text-[8px] font-black tracking-[0.16em] text-white">CHUOBASKET™</span>
                </div>

                <div className="flex flex-1 flex-col p-2 sm:p-3">
                  <h3 className="line-clamp-2 min-h-8 text-xs font-extrabold leading-4 sm:text-sm sm:leading-5 text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-sm font-black tracking-tight text-brand-700 sm:text-base"><span className="mr-1 text-[10px] font-bold text-slate-400">TSh</span>{item.priceTsh.toLocaleString('en-TZ')}</p>

                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                      <p className="flex items-center gap-1 text-[8px] font-semibold text-slate-400"><Eye className="size-3" />{t('views')}</p>
                      <p className="mt-0.5 text-[10px] font-black tabular-nums text-ink">{item.views.toLocaleString('en-TZ')}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                      <p className="flex items-center gap-1 text-[9px] font-semibold text-slate-400"><MessageCircle className="size-3" />{t('whatsappClicks')}</p>
                      <p className="mt-1 text-xs font-black tabular-nums text-ink">{item.whatsappClicks.toLocaleString('en-TZ')}</p>
                    </div>
                  </div>

                  {(item.featuredUntilLabel || item.boostedAtLabel) && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {item.featuredUntilLabel && <span className="inline-flex items-center gap-1 rounded-lg bg-violet/5 px-2 py-1.5 text-[9px] font-bold text-violet"><Sparkles className="size-3" />{t(item.featured ? 'featuredUntil' : 'featuredExpired', { date: item.featuredUntilLabel })}</span>}
                      {item.boostedAtLabel && <span className="inline-flex items-center gap-1 rounded-lg bg-lime/20 px-2 py-1.5 text-[9px] font-bold text-brand-950"><TrendingUp className="size-3" />{t('boostedOn', { date: item.boostedAtLabel })}</span>}
                    </div>
                  )}

                  <div className="mt-auto border-t border-divider pt-3">
                    <ListingActions id={item.id} status={item.status} />
                    {item.status === 'published' && <><PriceDropControl currentPrice={item.priceTsh} listingId={item.id} /><div className="mt-2"><ListingPromotionActions featured={item.featured} listingId={item.id} /></div></>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
