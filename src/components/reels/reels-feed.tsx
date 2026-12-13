'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type SyntheticEvent } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { Clapperboard, LoaderCircle, Plus, ShieldCheck, Upload, UserRound, Volume2, VolumeX, X } from 'lucide-react';

type Reel = {
  id: string;
  caption: string;
  createdAt: string;
  listingId: string;
  listingTitle: string;
  priceTsh: number;
  sellerUsername: string;
  sellerProfileImageUrl: string | null;
  universityName: string | null;
  videoUrl: string;
};

type OwnedListing = {
  id: string;
  title: string;
  priceTsh: number;
  status: string;
};

type Props = {
  canUpload: boolean;
  locale: string;
};

const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const MAX_DURATION_SECONDS = 60;

function formatPrice(value: number) {
  return `TSh ${value.toLocaleString('en-US')}`;
}

export function ReelsFeed({ canUpload, locale }: Props) {
  const router = useRouter();
  const isSwahili = locale === 'sw';
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [ownedListings, setOwnedListings] = useState<OwnedListing[]>([]);
  const [listingId, setListingId] = useState('');
  const [caption, setCaption] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [durationError, setDurationError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [listingsLoading, setListingsLoading] = useState(false);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const feedRef = useRef<HTMLDivElement>(null);
  const localVideoUrl = useMemo(
    () => (videoFile ? URL.createObjectURL(videoFile) : ''),
    [videoFile],
  );

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setFeedError('');
    try {
      const response = await fetch('/api/reels', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'feed_unavailable');
      setReels(Array.isArray(data.reels) ? data.reels : []);
    } catch {
      setFeedError(
        isSwahili
          ? 'Video hazijaweza kupakiwa. Tafadhali jaribu tena.'
          : 'Videos could not be loaded. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [isSwahili]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    if (!feedRef.current || reels.length === 0) return;
    const root = feedRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = visible?.target.getAttribute('data-reel-id');
        if (id) setActiveId(id);
      },
      { root, threshold: [0.35, 0.6, 0.8] },
    );

    root.querySelectorAll<HTMLElement>('[data-reel-id]').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [reels]);

  useEffect(() => {
    videoRefs.current.forEach((video, id) => {
      if (id === activeId) {
        video.muted = muted;
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [activeId, muted, reels]);

  useEffect(() => {
    return () => {
      if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    };
  }, [localVideoUrl]);

  async function openUpload() {
    if (!canUpload) {
      router.push('/login');
      return;
    }
    setUploadOpen(true);
    setUploadError('');
    setUploadSuccess('');
    setListingsLoading(true);
    try {
      const response = await fetch('/api/listings', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'listings_unavailable');
      const rows = (Array.isArray(data.listings) ? data.listings : [])
        .filter((item: OwnedListing) => item.status === 'published');
      setOwnedListings(rows);
      setListingId((current) => current || rows[0]?.id || '');
    } catch {
      setUploadError(
        isSwahili
          ? 'Imeshindikana kupata bidhaa zako zilizochapishwa. Hakikisha umeingia na umekamilisha taarifa za akaunti.'
          : 'Could not load your published products. Please sign in and complete your account setup.',
      );
    } finally {
      setListingsLoading(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setDurationError('');
    setUploadError('');
    if (!selected) {
      setVideoFile(null);
      return;
    }
    if (selected.type !== 'video/mp4' || !selected.name.toLowerCase().endsWith('.mp4')) {
      setVideoFile(null);
      setUploadError(isSwahili ? 'Chagua video ya MP4 pekee.' : 'Choose an MP4 video only.');
      return;
    }
    if (selected.size > MAX_VIDEO_BYTES) {
      setVideoFile(null);
      setUploadError(isSwahili ? 'Video imezidi MB 15. Ibanie kabla ya kupakia.' : 'Video exceeds 15 MB. Compress it before uploading.');
      return;
    }
    setVideoFile(selected);
  }

  function handleVideoMetadata(event: SyntheticEvent<HTMLVideoElement>) {
    const duration = event.currentTarget.duration;
    if (Number.isFinite(duration) && duration > MAX_DURATION_SECONDS) {
      setVideoFile(null);
      setDurationError(
        isSwahili
          ? 'Video iwe na urefu wa sekunde 60 au chini.'
          : 'Video must be 60 seconds or shorter.',
      );
    }
  }

  async function submitReel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!videoFile || !listingId || uploading) return;
    setUploading(true);
    setUploadError('');
    setUploadSuccess('');

    try {
      const signedResponse = await fetch('/api/reels/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId,
          contentType: 'video/mp4',
          size: videoFile.size,
        }),
      });
      const signed = await signedResponse.json();
      if (!signedResponse.ok) throw new Error(signed.error || 'upload_signing_failed');

      const uploadResponse = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'video/mp4' },
        body: videoFile,
      });
      if (!uploadResponse.ok) throw new Error('r2_upload_failed');

      const savedResponse = await fetch('/api/reels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId,
          objectKey: signed.objectKey,
          caption: caption.trim(),
        }),
      });
      const saved = await savedResponse.json();
      if (!savedResponse.ok) throw new Error(saved.error || 'reel_save_failed');

      setUploadSuccess(isSwahili ? 'Video imechapishwa!' : 'Your video is published!');
      setVideoFile(null);
      setCaption('');
      setUploadOpen(false);
      await loadFeed();
      feedRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const code = error instanceof Error ? error.message : 'upload_failed';
      const messages: Record<string, [string, string]> = {
        r2_upload_failed: ['Video haikuweza kuhifadhiwa kwenye R2. Kagua muunganisho kisha ujaribu tena.', 'The video could not be uploaded to R2. Check your connection and try again.'],
        published_listing_required: ['Chagua bidhaa yako iliyochapishwa.', 'Choose one of your published products.'],
        storage_not_configured: ['R2 haijaunganishwa kwenye mazingira haya.', 'R2 is not configured in this environment.'],
        rate_limited: ['Umefikia kikomo cha video 2 kwa siku.', 'You have reached the limit of 2 videos per day.'],
        reels_storage_limit_reached: ['Nafasi ya bure ya Reels imejaa. Ondoa video za zamani au panua nafasi ya R2 kabla ya kuongeza nyingine.', 'The free Reels storage budget is full. Remove older videos or increase R2 storage before adding more.'],
        invalid_upload: ['Video haikidhi masharti ya kupakia.', 'The video does not meet the upload requirements.'],
      };
      const pair = messages[code];
      setUploadError(pair ? pair[isSwahili ? 0 : 1] : (isSwahili ? 'Video haikupakiwa. Jaribu tena.' : 'The video could not be uploaded. Please try again.'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="mx-auto w-full max-w-[620px]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-700">CHUOBASKET™</p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-black tracking-tight text-ink">
              <Clapperboard className="size-6 text-brand-700" />
              Reels
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              {isSwahili ? 'Gundua bidhaa kupitia video fupi za wanachuo.' : 'Discover products through short campus videos.'}
            </p>
          </div>
          {canUpload ? (
            <button
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800"
              onClick={() => void openUpload()}
              type="button"
            >
              <Plus className="size-4" />
              {isSwahili ? 'Tuma video' : 'Post video'}
            </button>
          ) : (
            <Link className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm" href="/login">
              <Plus className="size-4" />
              {isSwahili ? 'Ingia kupakia' : 'Sign in to post'}
            </Link>
          )}
        </div>

        {loading ? (
          <div className="flex h-[min(68svh,760px)] min-h-[480px] items-center justify-center rounded-[28px] border border-divider bg-slate-950 text-white">
            <div className="flex items-center gap-3 text-sm font-semibold"><LoaderCircle className="size-5 animate-spin" />{isSwahili ? 'Inapakia Reels…' : 'Loading Reels…'}</div>
          </div>
        ) : feedError ? (
          <div className="flex h-[min(68svh,760px)] min-h-[420px] flex-col items-center justify-center gap-4 rounded-[28px] border border-divider bg-surface p-6 text-center">
            <Clapperboard className="size-10 text-brand-700" />
            <p className="max-w-sm text-sm font-semibold text-ink">{feedError}</p>
            <button className="rounded-full bg-brand-700 px-4 py-2 text-xs font-bold text-white" onClick={() => void loadFeed()} type="button">
              {isSwahili ? 'Jaribu tena' : 'Try again'}
            </button>
          </div>
        ) : reels.length === 0 ? (
          <div className="flex h-[min(68svh,760px)] min-h-[420px] flex-col items-center justify-center gap-4 rounded-[28px] border border-dashed border-divider bg-surface px-7 text-center">
            <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-700"><Clapperboard className="size-8" /></div>
            <h2 className="text-lg font-black text-ink">{isSwahili ? 'Bado hakuna video' : 'No videos yet'}</h2>
            <p className="max-w-sm text-sm leading-6 text-ink-muted">
              {isSwahili ? 'Video za kwanza za bidhaa zitaonekana hapa. Muuzaji anaweza kuchagua bidhaa iliyochapishwa na kuongeza video fupi.' : 'The first product videos will appear here. Sellers can choose a published product and add a short video.'}
            </p>
            {canUpload && (
              <button className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-sm font-bold text-white" onClick={() => void openUpload()} type="button">
                <Upload className="size-4" />{isSwahili ? 'Kuwa wa kwanza kutuma video' : 'Post the first video'}
              </button>
            )}
          </div>
        ) : (
          <div
            className="h-[min(68svh,760px)] min-h-[480px] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-[28px] bg-slate-950 shadow-xl"
            ref={feedRef}
          >
            {reels.map((reel, index) => (
              <article
                className="relative isolate h-full min-h-[480px] w-full snap-start snap-always overflow-hidden bg-slate-950"
                data-reel-id={reel.id}
                key={reel.id}
              >
                <video
                  autoPlay={index === 0}
                  className="absolute inset-0 size-full object-cover"
                  loop
                  muted={muted}
                  playsInline
                  preload="none"
                  ref={(node) => {
                    if (node) videoRefs.current.set(reel.id, node);
                    else videoRefs.current.delete(reel.id);
                  }}
                  src={reel.videoUrl}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/25" />
                <div className="absolute right-3 top-3 rounded-full border border-white/20 bg-black/35 px-3 py-1.5 text-[10px] font-bold text-white backdrop-blur">
                  {index + 1} / {reels.length}
                </div>
                <button
                  aria-label={muted ? (isSwahili ? 'Washa sauti' : 'Unmute video') : (isSwahili ? 'Zima sauti' : 'Mute video')}
                  className="absolute right-3 top-14 flex size-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur"
                  onClick={() => setMuted((value) => !value)}
                  type="button"
                >
                  {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
                </button>
                <div className="absolute inset-x-0 bottom-0 space-y-3 p-4 pb-6 text-white sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/35 bg-white/15 text-sm font-black">
                        {reel.sellerProfileImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img alt="" className="size-full object-cover" src={reel.sellerProfileImageUrl} />
                        ) : (
                          <UserRound className="size-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold">@{reel.sellerUsername}</p>
                        <p className="truncate text-[10px] text-white/70">{reel.universityName || (isSwahili ? 'Mwanafunzi' : 'Student seller')}</p>
                      </div>
                    </div>
                    <Link
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/50 bg-white/15 px-3 py-2 text-[10px] font-extrabold text-white backdrop-blur transition hover:bg-white/25"
                      href={`/seller/${encodeURIComponent(reel.sellerUsername)}`}
                    >
                      <UserRound className="size-3.5" />
                      {isSwahili ? 'Profile' : 'View profile'}
                    </Link>
                  </div>
                  <div className="space-y-1">
                    <p className="line-clamp-2 text-lg font-black leading-tight">{reel.listingTitle}</p>
                    <p className="line-clamp-2 text-xs leading-5 text-white/85">{reel.caption || (isSwahili ? 'Fungua wasifu wa muuzaji kupata taarifa kamili za bidhaa.' : 'Open the seller profile for full product details.')}</p>
                    <p className="pt-1 text-base font-black text-amber-300">{formatPrice(reel.priceTsh)}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <aside className="hidden space-y-3 lg:block">
        <div className="rounded-3xl border border-divider bg-surface p-5 shadow-sm">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><ShieldCheck className="size-6" /></div>
          <h2 className="mt-4 text-sm font-black text-ink">{isSwahili ? 'Video za bidhaa halisi' : 'Real product videos'}</h2>
          <p className="mt-2 text-xs leading-6 text-ink-muted">
            {isSwahili ? 'Kila Reel inaunganishwa na bidhaa iliyochapishwa na profile ya muuzaji. Taarifa zaidi zinapatikana kwenye profile yake.' : 'Every Reel is linked to a published product and its seller profile. Full details are available on the seller profile.'}
          </p>
        </div>
        <div className="rounded-3xl border border-divider bg-surface p-5 shadow-sm">
          <h2 className="text-sm font-black text-ink">{isSwahili ? 'Masharti ya video' : 'Video guidelines'}</h2>
          <ul className="mt-3 space-y-2 text-xs leading-5 text-ink-muted">
            <li>• MP4 only</li>
            <li>• {isSwahili ? 'Hadi sekunde 60' : 'Up to 60 seconds'}</li>
            <li>• {isSwahili ? 'Ukubwa wa juu MB 15' : 'Maximum size 15 MB'}</li>
            <li>• {isSwahili ? 'Chagua bidhaa iliyochapishwa' : 'Choose a published product'}</li>
          </ul>
        </div>
      </aside>

      {uploadOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <section aria-labelledby="reel-upload-title" aria-modal="true" className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-divider bg-white p-5 shadow-2xl sm:rounded-[28px]" role="dialog">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-700">CHUOBASKET REELS</p>
                <h2 className="mt-1 text-xl font-black text-ink" id="reel-upload-title">{isSwahili ? 'Tuma video ya bidhaa' : 'Post a product video'}</h2>
                <p className="mt-1 text-xs text-ink-muted">{isSwahili ? 'Video itaonekana kwenye Reels na itaunganishwa na profile yako.' : 'Your video will appear in Reels and link to your seller profile.'}</p>
              </div>
              <button aria-label={isSwahili ? 'Funga' : 'Close'} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-canvas text-ink-muted" onClick={() => setUploadOpen(false)} type="button"><X className="size-5" /></button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={submitReel}>
              <label className="block space-y-2">
                <span className="text-xs font-bold text-ink">{isSwahili ? 'Chagua bidhaa' : 'Choose a product'}</span>
                <select className="h-12 w-full rounded-xl border border-divider bg-white px-3 text-sm text-ink outline-none focus:border-brand-600" disabled={listingsLoading || ownedListings.length === 0} onChange={(event) => setListingId(event.target.value)} required value={listingId}>
                  <option value="">{listingsLoading ? (isSwahili ? 'Inapakia bidhaa…' : 'Loading products…') : (isSwahili ? 'Chagua bidhaa iliyochapishwa' : 'Select a published product')}</option>
                  {ownedListings.map((listing) => <option key={listing.id} value={listing.id}>{listing.title} — {formatPrice(listing.priceTsh)}</option>)}
                </select>
                {ownedListings.length === 0 && !listingsLoading && <span className="block text-[11px] leading-5 text-ink-muted">{isSwahili ? 'Huna bidhaa iliyochapishwa. Chapisha bidhaa kwanza, kisha urudi hapa.' : 'You have no published products. Publish a product first, then return here.'}</span>}
              </label>

              <label className="block space-y-2">
                <span className="text-xs font-bold text-ink">{isSwahili ? 'Video ya MP4' : 'MP4 video'}</span>
                <input accept="video/mp4,.mp4" className="block w-full cursor-pointer rounded-xl border border-divider bg-canvas p-3 text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-brand-700 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white" onChange={handleFileChange} required type="file" />
                <span className="block text-[11px] text-ink-muted">{isSwahili ? 'Hadi sekunde 60 na MB 15. Video kubwa zaidi ibanwe kabla ya kupakiwa.' : 'Up to 60 seconds and 15 MB. Compress larger videos before uploading.'}</span>
              </label>

              {localVideoUrl && <video className="max-h-64 w-full rounded-2xl bg-black object-contain" controls onLoadedMetadata={handleVideoMetadata} playsInline src={localVideoUrl} />}
              {durationError && <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">{durationError}</p>}

              <label className="block space-y-2">
                <span className="text-xs font-bold text-ink">{isSwahili ? 'Maelezo mafupi (si lazima)' : 'Short caption (optional)'}</span>
                <textarea className="min-h-20 w-full resize-y rounded-xl border border-divider bg-white p-3 text-sm text-ink outline-none focus:border-brand-600" maxLength={180} onChange={(event) => setCaption(event.target.value)} placeholder={isSwahili ? 'Eleza jambo muhimu kuhusu bidhaa…' : 'Add a short note about the product…'} value={caption} />
                <span className="block text-right text-[10px] text-ink-muted">{caption.length}/180</span>
              </label>

              {uploadError && <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">{uploadError}</p>}
              {uploadSuccess && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{uploadSuccess}</p>}

              <div className="flex gap-2 pt-1">
                <button className="flex-1 rounded-xl border border-divider px-4 py-3 text-sm font-bold text-ink" onClick={() => setUploadOpen(false)} type="button">{isSwahili ? 'Ghairi' : 'Cancel'}</button>
                <button className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={!videoFile || !listingId || uploading || Boolean(durationError) || ownedListings.length === 0} type="submit">
                  {uploading ? <><LoaderCircle className="size-4 animate-spin" />{isSwahili ? 'Inapakia…' : 'Uploading…'}</> : <><Upload className="size-4" />{isSwahili ? 'Chapisha Reel' : 'Publish Reel'}</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
