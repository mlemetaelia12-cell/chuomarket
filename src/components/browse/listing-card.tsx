import { Link } from '@/i18n/navigation';

import { ProductImage } from '@/components/browse/product-image';
import { SaveHeart } from '@/components/browse/save-heart';

type Props = {
  listing: {
    id: string;
    title: string;
    priceTsh: number;
    category: string;
    condition: string;
    createdAt: Date;
    images: { id: string; fileUrl: string }[];
    owner?: { username: string } | null;
    university?: { acronym: string } | null;
  };
  loggedIn: boolean;
  favoriteIds: string[];
};

const conditionLabels: Record<string, string> = {
  new: 'New',
  like_new: 'Like New',
  used: 'Used',
  refurbished: 'Refurbished',
};

/** Product-first marketplace card: image, campus badge, save, price, seller. */
export function ListingCard({ listing, loggedIn, favoriteIds }: Props) {
  const imageUrl = listing.images[0]?.fileUrl ?? null;
  const campus = listing.university?.acronym;
  const condition = conditionLabels[listing.condition] ?? 'Used';

  return (
    <article className="group min-w-0">
      <Link aria-label={listing.title} className="block min-w-0" href={`/listing/${listing.id}`}>
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-divider bg-canvas">
          <ProductImage
            alt={listing.title}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            src={imageUrl}
          />

          <span className="absolute left-2 top-2 inline-flex max-w-[calc(100%-3.5rem)] items-center gap-1 truncate rounded-full border border-white/60 bg-white/85 px-2 py-1 text-[9px] font-extrabold text-ink shadow-sm backdrop-blur">
            {campus ? (
              <>
                <span aria-hidden="true">📍</span>
                <span className="truncate">{campus}</span>
                <span aria-hidden="true" className="text-slate-300">•</span>
              </>
            ) : null}
            <span className="truncate text-slate-600">{condition}</span>
          </span>

          <div className="absolute right-2 top-2">
            <SaveHeart
              initialFavorite={favoriteIds.includes(listing.id)}
              listingId={listing.id}
              loggedIn={loggedIn}
            />
          </div>
        </div>

        <div className="mt-2.5 space-y-1">
          <h3 className="line-clamp-2 break-words text-[12.5px] font-semibold leading-snug text-ink transition group-hover:text-brand-800 sm:text-[13.5px]">
            {listing.title}
          </h3>
          <p className="text-[15px] font-black tabular-nums tracking-tight text-ink sm:text-base">
            <span className="mr-1 text-[10px] font-bold text-ink-muted">TSh</span>
            {listing.priceTsh.toLocaleString('en-US')}
          </p>
          {listing.owner?.username && (
            <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-ink-muted">
              <span className="truncate">@{listing.owner.username}</span>
              <span aria-label="Verified student" className="grid size-3.5 shrink-0 place-items-center rounded-full bg-brand-700 text-[8px] font-black text-white">
                ✓
              </span>
            </p>
          )}
        </div>
      </Link>
    </article>
  );
}
