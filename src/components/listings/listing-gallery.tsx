'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Heart, LoaderCircle } from 'lucide-react';

type GalleryImage = { id: string; fileUrl: string };

type Props = {
  listingId: string;
  title: string;
  images: GalleryImage[];
  initialFavorite: boolean;
  /** e.g. "UDSM • Main Campus" */
  campusLabel: string;
  isFeatured: boolean;
  promotedLabel: string;
  isSw: boolean;
};

export function ListingGallery({
  listingId,
  title,
  images,
  initialFavorite,
  campusLabel,
  isFeatured,
  promotedLabel,
  isSw,
}: Props) {
  const t = useTranslations('Browse');

  const [active, setActive] = useState(0);
  const [favorited, setFavorited] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const trackRef = useRef<HTMLDivElement | null>(null);

  const hasImages = images.length > 0;
  const safeIndex = Math.min(active, Math.max(images.length - 1, 0));

  async function toggleFavorite() {
    setBusy(true);
    setNotice('');

    try {
      const response = await fetch(`/api/listings/${listingId}/favorite`, {
        method: 'POST',
      });

      if (response.status === 401) {
        setNotice(t('loginToFavorite'));
        return;
      }

      const result = (await response.json()) as { favorited?: boolean };

      if (!response.ok || typeof result.favorited !== 'boolean') {
        throw new Error('favorite_failed');
      }

      setFavorited(result.favorited);
      setNotice(result.favorited ? t('saved') : (isSw ? 'Imeondolewa' : 'Removed'));
    } catch {
      setNotice(t('actionFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = typeof window !== 'undefined' ? window.location.href : '';

    const navigatorWithShare = navigator as Navigator & {
      share?: (data: { title: string; url: string }) => Promise<void>;
    };

    if (typeof navigatorWithShare.share === 'function') {
      try {
        await navigatorWithShare.share({ title, url });
        return;
      } catch {
        // User dismissed the share sheet — fall through to clipboard.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice(isSw ? 'Imeshindikana kushiriki' : 'Could not share this listing');
    }
  }

  function handleCarouselScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    setActive(Math.max(0, Math.min(index, images.length - 1)));
  }

  function goToSlide(index: number) {
    const track = trackRef.current;
    setActive(index);
    if (track) {
      track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
    }
  }

  const saveButton = (
    <button
      aria-pressed={favorited}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-extrabold shadow-sm backdrop-blur transition ${
        favorited
          ? 'border-rose-200 bg-rose-50/95 text-rose-600'
          : 'border-white/70 bg-white/90 text-ink hover:bg-white'
      } disabled:cursor-not-allowed disabled:opacity-60`}
      disabled={busy}
      onClick={() => void toggleFavorite()}
      type="button"
    >
      {busy ? (
        <LoaderCircle className="size-3.5 animate-spin" />
      ) : (
        <Heart className="size-3.5" fill={favorited ? 'currentColor' : 'none'} />
      )}
      {favorited ? t('saved') : `${t('favorite')} ♡`}
    </button>
  );

  const shareButton = (
    <button
      className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/90 px-3 py-2 text-[11px] font-extrabold text-ink shadow-sm backdrop-blur transition hover:bg-white"
      onClick={() => void share()}
      type="button"
    >
      {copied ? (isSw ? 'Imenakiliwa ✓' : 'Copied ✓') : `${isSw ? 'Shiriki' : 'Share'} ↗`}
    </button>
  );

  const campusBadge = (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/90 px-3 py-2 text-[11px] font-extrabold text-ink shadow-sm backdrop-blur">
      <span aria-hidden="true">📍</span>
      {campusLabel}
    </span>
  );

  return (
    <section aria-label={isSw ? 'Picha za bidhaa' : 'Product images'}>
      {/* Mobile: swipeable photo carousel with dot indicators */}
      <div className="md:hidden">
        {hasImages ? (
          <div className="relative overflow-hidden rounded-2xl border border-divider bg-white shadow-sm">
            <div
              className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth overflow-y-hidden"
              onScroll={handleCarouselScroll}
              ref={trackRef}
              style={{ scrollbarWidth: 'none' }}
            >
              {images.map((image, index) => (
                <div
                  className="relative aspect-[4/3] w-full shrink-0 snap-center bg-gradient-to-br from-slate-50 to-slate-100"
                  key={image.id}
                >
                  <Image
                    alt={`${title} ${index + 1}`}
                    className="object-contain"
                    fill
                    priority={index === 0}
                    sizes="100vw"
                    src={image.fileUrl}
                    unoptimized
                  />
                </div>
              ))}
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
              <span className="pointer-events-auto">{campusBadge}</span>
              <span className="pointer-events-auto flex shrink-0 gap-2">
                {saveButton}
                {shareButton}
              </span>
            </div>

            {isFeatured && (
              <span className="absolute bottom-12 left-1/2 -translate-x-1/2 rounded-full bg-brand-800/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg backdrop-blur">
                ✦ {promotedLabel}
              </span>
            )}

            {images.length > 1 && (
              <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-1.5">
                {images.map((image, index) => (
                  <button
                    aria-label={`${isSw ? 'Picha' : 'Photo'} ${index + 1}`}
                    className={`size-2 rounded-full transition ${
                      index === safeIndex ? 'w-4 bg-brand-700' : 'bg-white/80'
                    }`}
                    key={image.id}
                    onClick={() => goToSlide(index)}
                    type="button"
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="relative flex aspect-[4/3] flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-brand-950 via-brand-800 to-brand-700 text-white">
            <span className="text-5xl">✦</span>
            <p className="mt-3 text-xs font-black tracking-[0.2em]">CHUOBASKET™</p>
            <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-[11px] font-extrabold text-white backdrop-blur">
                📍 {campusLabel}
              </span>
              <span className="flex shrink-0 gap-2">
                {saveButton}
                {shareButton}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Desktop: large main image + interactive square thumbnail switcher */}
      <div className="hidden md:block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-divider bg-gradient-to-br from-slate-50 to-slate-100 shadow-sm">
          {hasImages ? (
            <Image
              alt={title}
              className="object-contain"
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 610px"
              src={images[safeIndex].fileUrl}
              unoptimized
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-brand-950 via-brand-800 to-brand-700 text-white">
              <span className="text-5xl">✦</span>
              <p className="mt-3 text-xs font-black tracking-[0.2em]">CHUOBASKET™</p>
            </div>
          )}

          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
            {campusBadge}
            <span className="flex shrink-0 gap-2">
              {saveButton}
              {shareButton}
            </span>
          </div>

          {isFeatured && (
            <span className="absolute bottom-3 left-3 rounded-full bg-brand-800/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg backdrop-blur">
              ✦ {promotedLabel}
            </span>
          )}
        </div>

        {images.length > 1 && (
          <div className="mt-3 grid grid-cols-5 gap-2.5 lg:grid-cols-6">
            {images.map((image, index) => (
              <button
                aria-label={`${isSw ? 'Onyesha picha' : 'Show photo'} ${index + 1}`}
                aria-pressed={index === safeIndex}
                className={`relative aspect-square overflow-hidden rounded-xl border bg-slate-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 ${
                  index === safeIndex
                    ? 'border-brand-700 ring-2 ring-brand-700/30'
                    : 'border-divider hover:border-brand-700/50'
                }`}
                key={image.id}
                onClick={() => setActive(index)}
                type="button"
              >
                <Image
                  alt={`${title} ${index + 1}`}
                  className="object-contain p-1"
                  fill
                  sizes="100px"
                  src={image.fileUrl}
                  unoptimized
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {notice && (
        <p
          aria-live="polite"
          className="mt-2 text-xs font-semibold text-brand-800"
          role="status"
        >
          {notice}
        </p>
      )}
    </section>
  );
}