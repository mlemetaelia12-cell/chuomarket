import Image from 'next/image';
import { ArrowUpRight, ImageIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { getTranslations } from 'next-intl/server';

import { ListingInteractions } from '@/components/browse/listing-interactions';

type Props = {
  listing: {
    id: string;
    title: string;
    priceTsh: number;
    category: string;
    createdAt: Date;
    images: { id: string; fileUrl: string }[];
  };
  loggedIn: boolean;
  favoriteIds: string[];
};

export async function ListingCard({ listing, loggedIn, favoriteIds }: Props) {
  const t = await getTranslations('Browse');
  const imageUrl = listing.images[0]?.fileUrl ?? null;

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-xl hover:shadow-slate-900/10">
      <Link aria-label={listing.title} className="block min-w-0" href={`/listing/${listing.id}`}>
        <div className="relative aspect-[5/4] w-full overflow-hidden bg-gradient-to-br from-slate-50 to-slate-100">
          {imageUrl ? (
            <Image
              alt={listing.title}
              className="object-cover transition duration-700 ease-out group-hover:scale-105"
              fill
              loading="lazy"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              src={imageUrl}
              unoptimized
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
              <ImageIcon className="size-8" strokeWidth={1.5} />
              <span className="text-[9px] font-bold uppercase tracking-wider">{t('noResults')}</span>
            </div>
          )}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-70" />
          <span className="absolute left-2 top-2 max-w-[82%] truncate rounded-md border border-white/70 bg-white/95 px-2 py-1 text-[9px] font-extrabold text-slate-700 shadow-sm backdrop-blur">
            {t(`categories.${listing.category}`)}
          </span>
          <span className="absolute bottom-2 right-2 flex size-7 items-center justify-center rounded-full bg-white/95 text-brand-700 shadow-md transition group-hover:bg-brand-700 group-hover:text-white">
            <ArrowUpRight className="size-4" />
          </span>
        </div>

        <div className="flex min-h-[84px] flex-col justify-between gap-1.5 p-2.5">
          <h3 className="line-clamp-2 min-h-9 break-words text-xs font-bold leading-[1.15rem] text-slate-800 transition-colors group-hover:text-brand-700 sm:text-sm">
            {listing.title}
          </h3>
          <div className="flex items-end justify-between gap-2">
            <p className="min-w-0 truncate text-xs font-black tracking-tight text-ink sm:text-sm">
              <span className="mr-1 hidden text-[9px] font-bold text-slate-400 sm:inline">TSh</span>
              {listing.priceTsh.toLocaleString('en-TZ')}
            </p>
            <span className="shrink-0 text-[9px] font-medium text-slate-400">{t('latest')}</span>
          </div>
        </div>
      </Link>

      <div className="mt-auto border-t border-slate-100 bg-slate-50/80 px-2.5 py-2">
        <ListingInteractions
          compact
          initialFavorite={favoriteIds.includes(listing.id)}
          listingId={listing.id}
          loggedIn={loggedIn}
          title={listing.title}
        />
      </div>
    </article>
  );
}
