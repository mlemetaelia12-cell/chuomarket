'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type SyntheticEvent,
} from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import {
  ArrowDownToLine,
  Bookmark,
  Check,
  Clapperboard,
  Heart,
  LoaderCircle,
  MessageCircle,
  Plus,
  Send,
  Share2,
  ShoppingBag,
  Sparkles,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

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

type ReelComment = {
  id: string;
  body: string;
  createdAt: string;
  username: string;
  profileImageUrl: string | null;
};

type Engagement = {
  likeCount: number;
  viewCount: number;
  commentCount: number;
  followerCount: number;
  liked: boolean;
  favorited: boolean;
  following: boolean;
  comments?: ReelComment[];
};

type OwnedListing = {
  id: string;
  title: string;
  priceTsh: number;
  status: string;
};

type Props = {
  canUpload: boolean;
  initialReelId?: string | null;
  locale: string;
};

const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const MAX_DURATION_SECONDS = 60;

const EMPTY_ENGAGEMENT: Engagement = {
  likeCount: 0,
  viewCount: 0,
  commentCount: 0,
  followerCount: 0,
  liked: false,
  favorited: false,
  following: false,
  comments: [],
};

function formatPrice(value: number) {
  return `TSh ${value.toLocaleString('en-US')}`;
}

function compactCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(0)}K`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function relativeTime(value: string, sw: boolean) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return sw ? 'sasa hivi' : 'just now';
  if (seconds < 3600) return sw ? `dakika ${Math.floor(seconds / 60)} zilizopita` : `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return sw ? `saa ${Math.floor(seconds / 3600)} zilizopita` : `${Math.floor(seconds / 3600)}h ago`;
  return sw ? `siku ${Math.floor(seconds / 86400)} zilizopita` : `${Math.floor(seconds / 86400)}d ago`;
}

export function ReelsFeed({ canUpload, initialReelId = null, locale }: Props) {
  const router = useRouter();
  const isSwahili = locale === 'sw';
  const [reels, setReels] = useState<Reel[]>([]);
  const [engagement, setEngagement] = useState<Record<string, Engagement>>({});
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [activeTab, setActiveTab] = useState<'for-you' | 'saved'>('for-you');
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [interactionBusy, setInteractionBusy] = useState<string | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [pausedIds, setPausedIds] = useState<Set<string>>(() => new Set());
  const [isDesktop, setIsDesktop] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [ownedListings, setOwnedListings] = useState<OwnedListing[]>([]);
  const [listingId, setListingId] = useState('');
  const [caption, setCaption] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [durationError, setDurationError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [listingsLoading, setListingsLoading] = useState(false);

  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const feedRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef(new Map<string, number>());
  const localVideoUrl = useMemo(
    () => (videoFile ? URL.createObjectURL(videoFile) : ''),
    [videoFile],
  );

  const activeReel = reels.find((reel) => reel.id === activeId) ?? null;
  const activeStats = activeId ? engagement[activeId] ?? EMPTY_ENGAGEMENT : EMPTY_ENGAGEMENT;

  const visibleReels = useMemo(
    () => activeTab === 'saved'
      ? reels.filter((reel) => engagement[reel.id]?.favorited)
      : reels,
    [activeTab, engagement, reels],
  );

  const refreshEngagement = useCallback(async (id: string, includeComments = false) => {
    try {
      const response = await fetch(
        `/api/reels/${id}/engagement${includeComments ? '?comments=1' : ''}`,
        { cache: 'no-store' },
      );
      if (!response.ok) return;
      const data = await response.json() as Engagement;
      setEngagement((current) => ({ ...current, [id]: data }));
    } catch {
      // Keep the last successful live state on transient network interruptions.
    }
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setFeedError('');
    try {
      const feedUrl = initialReelId ? `/api/reels?id=${encodeURIComponent(initialReelId)}` : '/api/reels';
      const response = await fetch(feedUrl, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'feed_unavailable');
      const rows: Reel[] = Array.isArray(data.reels) ? data.reels : [];
      setReels(rows);
      const initial = await Promise.all(
        rows.map(async (reel) => {
          try {
            const result = await fetch(`/api/reels/${reel.id}/engagement`, { cache: 'no-store' });
            if (!result.ok) return null;
            return [reel.id, await result.json() as Engagement] as const;
          } catch {
            return null;
          }
        }),
      );
      setEngagement((current) => ({
        ...current,
        ...Object.fromEntries(initial.filter((item): item is readonly [string, Engagement] => item !== null)),
      }));
    } catch {
      setFeedError(
        isSwahili
          ? 'Video hazijaweza kupakiwa. Tafadhali jaribu tena.'
          : 'Videos could not be loaded. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [initialReelId, isSwahili]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!feedRef.current || visibleReels.length === 0) return;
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
  }, [visibleReels]);

  useEffect(() => {
    if (!initialReelId || !feedRef.current || visibleReels.length === 0) return;
    const root = feedRef.current;
    const target = Array.from(root.querySelectorAll<HTMLElement>('[data-reel-id]'))
      .find((element) => element.dataset.reelId === initialReelId);
    if (!target) return;
    root.scrollTo({ top: target.offsetTop, behavior: 'smooth' });
    setActiveId(initialReelId);
  }, [initialReelId, visibleReels]);

  useEffect(() => {
    videoRefs.current.forEach((video, id) => {
      if (id === activeId && !pausedIds.has(id)) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [activeId, pausedIds, visibleReels]);

  useEffect(() => {
    if (!activeId) return;
    const includeComments = commentOpen || isDesktop;
    void refreshEngagement(activeId, includeComments);
    const timer = window.setInterval(() => {
      void refreshEngagement(activeId, includeComments);
    }, includeComments ? 4500 : 3000);
    return () => window.clearInterval(timer);
  }, [activeId, commentOpen, isDesktop, refreshEngagement]);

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

    try {
      const signedResponse = await fetch('/api/reels/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, contentType: 'video/mp4', size: videoFile.size }),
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
        body: JSON.stringify({ listingId, objectKey: signed.objectKey, caption: caption.trim() }),
      });
      const saved = await savedResponse.json();
      if (!savedResponse.ok) throw new Error(saved.error || 'reel_save_failed');

      setVideoFile(null);
      setCaption('');
      setUploadOpen(false);
      setActiveTab('for-you');
      await loadFeed();
      feedRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const code = error instanceof Error ? error.message : 'upload_failed';
      const messages: Record<string, [string, string]> = {
        r2_upload_failed: ['Video haikuweza kuhifadhiwa kwenye R2. Kagua muunganisho kisha ujaribu tena.', 'The video could not be uploaded to R2. Check your connection and try again.'],
        published_listing_required: ['Chagua bidhaa yako iliyochapishwa.', 'Choose one of your published products.'],
        storage_not_configured: ['R2 haijaunganishwa kwenye mazingira haya.', 'R2 is not configured in this environment.'],
        rate_limited: ['Umefikia kikomo cha video 2 kwa siku.', 'You have reached the limit of 2 videos per day.'],
        reels_storage_limit_reached: ['Nafasi ya bure ya Shorts imejaa. Ondoa video za zamani au panua nafasi ya R2 kabla ya kuongeza nyingine.', 'The free Shorts storage budget is full. Remove older videos or increase R2 storage before adding more.'],
        invalid_upload: ['Video haikidhi masharti ya kupakia.', 'The video does not meet the upload requirements.'],
      };
      const pair = messages[code];
      setUploadError(pair ? pair[isSwahili ? 0 : 1] : (isSwahili ? 'Video haikupakiwa. Jaribu tena.' : 'The video could not be uploaded. Please try again.'));
    } finally {
      setUploading(false);
    }
  }

  async function sendInteraction(action: 'like' | 'favorite' | 'follow', reel: Reel) {
    if (!canUpload) {
      router.push('/login');
      return;
    }
    if (interactionBusy) return;
    setInteractionBusy(`${reel.id}:${action}`);
    try {
      const response = await fetch(`/api/reels/${reel.id}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 428) router.push('/login');
        throw new Error(data.error || 'interaction_failed');
      }
      setEngagement((current) => ({ ...current, [reel.id]: data as Engagement }));
    } catch {
      void refreshEngagement(reel.id, commentOpen && reel.id === activeId);
    } finally {
      setInteractionBusy(null);
    }
  }

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeReel || !commentDraft.trim() || postingComment) return;
    if (!canUpload) {
      router.push('/login');
      return;
    }
    setPostingComment(true);
    try {
      const response = await fetch(`/api/reels/${activeReel.id}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'comment', body: commentDraft.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'comment_failed');
      setEngagement((current) => ({ ...current, [activeReel.id]: data as Engagement }));
      setCommentDraft('');
    } catch {
      // Retain the draft so the user can retry.
    } finally {
      setPostingComment(false);
    }
  }

  async function shareReel(reel: Reel) {
    const url = `${window.location.origin}/${locale}/reels?reel=${reel.id}`;
    const shareData = {
      title: `ChuoBasket Shorts — ${reel.listingTitle}`,
      text: isSwahili ? `Angalia bidhaa hii kwenye ChuoBasket: ${reel.listingTitle}` : `Check out this product on ChuoBasket: ${reel.listingTitle}`,
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        setShareMessage(isSwahili ? 'Link imenakiliwa!' : 'Link copied!');
        window.setTimeout(() => setShareMessage(''), 2200);
      }
    } catch {
      // The share sheet can be dismissed without taking action.
    }
  }

  async function downloadReel(reel: Reel) {
    if (downloadBusy) return;
    setDownloadBusy(true);
    try {
      const response = await fetch(`/api/reels/${reel.id}/download`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.downloadUrl) throw new Error('download_unavailable');
      window.location.assign(data.downloadUrl as string);
    } catch {
      setShareMessage(isSwahili ? 'Upakuaji haukufanikiwa. Jaribu tena.' : 'Download failed. Please try again.');
      window.setTimeout(() => setShareMessage(''), 2600);
    } finally {
      setDownloadBusy(false);
    }
  }

  function registerView(reelId: string) {
    const now = Date.now();
    const lastViewedAt = viewedRef.current.get(reelId) ?? 0;
    if (now - lastViewedAt < 8000) return;

    viewedRef.current.set(reelId, now);
    window.setTimeout(() => {
      const video = videoRefs.current.get(reelId);
      if (!video || video.paused || video.currentTime < 1) {
        viewedRef.current.delete(reelId);
        return;
      }

      void fetch(`/api/reels/${reelId}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'view', viewId: crypto.randomUUID() }),
      })
        .then(async (response) => {
          if (response.ok) {
            const data = await response.json() as Engagement;
            setEngagement((current) => ({ ...current, [reelId]: data }));
          }
        })
        .catch(() => undefined);
    }, 1600);
  }

  function togglePause(reelId: string) {
    setPausedIds((current) => {
      const next = new Set(current);
      if (next.has(reelId)) next.delete(reelId);
      else next.add(reelId);
      return next;
    });
  }

  function toggleMute(reelId: string) {
    const nextMuted = !muted;
    const video = videoRefs.current.get(reelId);

    // Update the active media element directly in the user's click gesture.
    // Muting/unmuting must not restart playback or reset the current time.
    if (video) video.muted = nextMuted;
    setMuted(nextMuted);
  }

  const savedCount = reels.filter((reel) => engagement[reel.id]?.favorited).length;

  return (
    <div className="fixed inset-0 z-[70] grid h-[100svh] w-full grid-cols-1 overflow-hidden bg-[#08090e] text-white lg:grid-cols-[220px_minmax(0,1fr)_360px]">
      <aside className="hidden h-full flex-col border-r border-white/10 px-5 py-7 lg:flex">
        <Link className="flex items-center gap-3" href="/">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-slate-950 shadow-lg"><ShoppingBag className="size-5" /></span>
          <span className="min-w-0"><span className="block text-base font-black tracking-tight text-white">ChuoBasket</span><span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-white/45">Campus marketplace</span></span>
        </Link>
        <div className="mt-10 space-y-2">
          <Link className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-white/65 transition hover:bg-white/10 hover:text-white" href="/">
            <ShoppingBag className="size-5" /> {isSwahili ? 'Soko' : 'Marketplace'}
          </Link>
          <button className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-black transition ${activeTab === 'for-you' ? 'bg-white/10 text-white ring-1 ring-white/10' : 'text-white/60 hover:bg-white/10 hover:text-white'}`} onClick={() => setActiveTab('for-you')} type="button">
            <Clapperboard className="size-5 text-[#f7d94c]" /> Shorts
          </button>
          <button className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-bold transition ${activeTab === 'saved' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/10 hover:text-white'}`} onClick={() => setActiveTab('saved')} type="button">
            <Bookmark className="size-5" /> {isSwahili ? 'Zilizohifadhiwa' : 'Saved videos'}
          </button>
        </div>
        <div className="mt-auto rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#f7d94c]">CHUOBASKET SHORTS</p>
          <p className="mt-2 text-sm font-bold leading-6 text-white">{isSwahili ? 'Gundua bidhaa mpya kupitia video za wanachuo.' : 'Discover campus products through short videos.'}</p>
          <button className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#f7d94c] px-3 py-3 text-xs font-black text-slate-950 transition hover:bg-[#ffe879]" onClick={() => void openUpload()} type="button"><Plus className="size-4" />{isSwahili ? 'Tuma video' : 'Post a video'}</button>
        </div>
      </aside>

      <section className="relative flex h-full min-w-0 items-center justify-center">
        <header className="absolute left-4 right-4 top-4 z-20 flex items-center justify-between gap-3 lg:hidden">
          <div className="min-w-0">
            <p className="text-[9px] font-black uppercase tracking-[0.23em] text-white/65">CHUOBASKET™ · CAMPUS STORIES</p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-black tracking-tight text-white">
              <Clapperboard className="size-6 text-[#f7d94c]" /> Shorts
              <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[8px] font-extrabold uppercase tracking-wider text-emerald-700">
                <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-emerald-500" /> LIVE
              </span>
            </h1>
          </div>
          <button
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-black/35 px-4 py-2.5 text-[11px] font-extrabold text-white shadow-lg backdrop-blur-xl transition hover:bg-black/60"
            onClick={() => void openUpload()}
            type="button"
          >
            <Plus className="size-4" /> {isSwahili ? 'Tuma video' : 'Post video'}
          </button>
        </header>

        <div className="absolute left-4 right-4 top-[76px] z-20 flex max-w-[340px] items-center gap-2 rounded-full border border-white/15 bg-black/35 p-1 backdrop-blur-xl lg:hidden">
          <button
            aria-pressed={activeTab === 'for-you'}
            className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${activeTab === 'for-you' ? 'bg-slate-950 text-white shadow-md' : 'text-ink-muted hover:bg-canvas'}`}
            onClick={() => setActiveTab('for-you')}
            type="button"
          >
            {isSwahili ? 'Kwa ajili yako' : 'For you'}
          </button>
          <button
            aria-pressed={activeTab === 'saved'}
            className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${activeTab === 'saved' ? 'bg-slate-950 text-white shadow-md' : 'text-ink-muted hover:bg-canvas'}`}
            onClick={() => setActiveTab('saved')}
            type="button"
          >
            <Bookmark className="size-3.5" /> {isSwahili ? 'Zilizohifadhiwa' : 'Saved'}
            <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${activeTab === 'saved' ? 'bg-white/15 text-white' : 'bg-canvas text-ink-muted'}`}>{savedCount}</span>
          </button>
        </div>

        {loading ? (
          <div className="flex h-full min-h-0 w-full items-center justify-center bg-[#08090e] text-white">
            <div className="flex items-center gap-3 text-sm font-semibold"><LoaderCircle className="size-5 animate-spin" />{isSwahili ? 'Inatayarisha Shorts…' : 'Preparing your Shorts…'}</div>
          </div>
        ) : feedError ? (
          <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-4 bg-[#08090e] p-6 text-center">
            <Clapperboard className="size-10 text-brand-700" />
            <p className="max-w-sm text-sm font-semibold text-ink">{feedError}</p>
            <button className="rounded-full bg-brand-700 px-4 py-2 text-xs font-bold text-white" onClick={() => void loadFeed()} type="button">{isSwahili ? 'Jaribu tena' : 'Try again'}</button>
          </div>
        ) : visibleReels.length === 0 ? (
          <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-4 bg-[#08090e] px-7 text-center">
            <div className="flex size-16 items-center justify-center rounded-[24px] bg-brand-50 text-brand-700"><Bookmark className="size-8" /></div>
            <h2 className="text-lg font-black text-ink">{activeTab === 'saved' ? (isSwahili ? 'Bado hujahifadhi video' : 'No saved videos yet') : (isSwahili ? 'Bado hakuna video' : 'No videos yet')}</h2>
            <p className="max-w-sm text-sm leading-6 text-ink-muted">{activeTab === 'saved' ? (isSwahili ? 'Gusa alama ya bookmark kwenye video ili kuihifadhi hapa.' : 'Tap the bookmark icon on a video to save it here.') : (isSwahili ? 'Video za kwanza za bidhaa zitaonekana hapa. Kuwa wa kwanza kushare bidhaa yako.' : 'The first product videos will appear here. Be the first to share your product.')}</p>
            {activeTab === 'for-you' && (
              <button className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-sm font-bold text-white" onClick={() => void openUpload()} type="button"><Plus className="size-4" />{isSwahili ? 'Tuma video ya kwanza' : 'Post the first video'}</button>
            )}
          </div>
        ) : (
          <div
            className="relative h-full min-h-0 w-full snap-y snap-mandatory overflow-y-auto overscroll-contain bg-slate-950 lg:rounded-[24px] lg:shadow-[0_24px_90px_rgba(0,0,0,0.45)] lg:ring-1 lg:ring-white/10" style={{ width: 'min(100%, 56.25svh)' }}
            ref={feedRef}
          >
            {visibleReels.map((reel, index) => {
              const stats = engagement[reel.id] ?? EMPTY_ENGAGEMENT;
              const isPaused = pausedIds.has(reel.id);
              const isFollowingBusy = interactionBusy === `${reel.id}:follow`;
              return (
                <article
                  className="relative isolate h-full min-h-0 w-full snap-start snap-always overflow-hidden bg-slate-950 text-white"
                  data-reel-id={reel.id}
                  key={reel.id}
                >
                  <video
                    autoPlay={index === 0 || reel.id === activeId}
                    className="absolute inset-0 size-full cursor-pointer object-cover"
                    loop
                    muted={muted}
                    playsInline
                    preload={index < 2 ? 'metadata' : 'none'}
                    onClick={() => togglePause(reel.id)}
                    onPlay={() => registerView(reel.id)}
                    ref={(node) => {
                      if (node) videoRefs.current.set(reel.id, node);
                      else videoRefs.current.delete(reel.id);
                    }}
                    src={reel.videoUrl}
                  />

                  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,.62)_0%,rgba(2,6,23,.08)_23%,rgba(2,6,23,.02)_48%,rgba(2,6,23,.86)_100%)]" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/25 via-transparent to-slate-950/25" />

                  <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1.5 backdrop-blur-xl">
                      <span className="size-2 animate-pulse rounded-full bg-lime-300 shadow-[0_0_12px_rgba(190,242,100,.9)]" />
                      <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white">ChuoBasket Shorts</span>
                    </div>
                    <button
                      aria-label={muted ? (isSwahili ? 'Washa sauti' : 'Unmute') : (isSwahili ? 'Zima sauti' : 'Mute')}
                      className="flex size-10 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white shadow-lg backdrop-blur-xl transition hover:scale-105 hover:bg-black/55"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleMute(reel.id);
                      }}
                      type="button"
                    >
                      {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                    </button>
                  </div>

                  {isPaused && (
                    <button
                      aria-label={isSwahili ? 'Endelea kucheza' : 'Resume video'}
                      className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-xl"
                      onClick={() => togglePause(reel.id)}
                      type="button"
                    >
                      <span className="ml-1 text-2xl">▶</span>
                    </button>
                  )}

                  <div className="absolute right-3 top-[28%] z-10 flex flex-col items-center gap-4 sm:right-4">
                    <div className="relative mb-1">
                      <Link
                        aria-label={`@${reel.sellerUsername}`}
                        className="flex size-12 items-center justify-center overflow-hidden rounded-full border-2 border-white/90 bg-gradient-to-br from-brand-600 to-brand-950 text-white shadow-[0_8px_28px_rgba(0,0,0,.35)]"
                        href={`/seller/${encodeURIComponent(reel.sellerUsername)}`}
                      >
                        {reel.sellerProfileImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img alt="" className="size-full object-cover" src={reel.sellerProfileImageUrl} />
                        ) : <UserRound className="size-6" />}
                      </Link>
                      <button
                        aria-label={stats.following ? (isSwahili ? 'Acha kufollow' : 'Unfollow seller') : (isSwahili ? 'Follow muuzaji' : 'Follow seller')}
                        className={`absolute -bottom-2 left-1/2 flex size-6 -translate-x-1/2 items-center justify-center rounded-full border-2 border-slate-950 shadow-lg transition hover:scale-110 ${stats.following ? 'bg-emerald-400 text-slate-950' : 'bg-lime-300 text-slate-950'}`}
                        disabled={isFollowingBusy}
                        onClick={() => void sendInteraction('follow', reel)}
                        type="button"
                      >
                        {stats.following ? <Check className="size-3.5" strokeWidth={3} /> : <Plus className="size-3.5" strokeWidth={3} />}
                      </button>
                    </div>

                    <button className="group flex flex-col items-center gap-1 text-white" onClick={() => void sendInteraction('like', reel)} type="button">
                      <span className={`flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110 ${stats.liked ? 'text-rose-400' : 'text-white'}`}>
                        <Heart className={`size-6 ${stats.liked ? 'fill-rose-400' : ''}`} />
                      </span>
                      <span className="text-[10px] font-black drop-shadow">{compactCount(stats.likeCount)}</span>
                    </button>

                    <button className="group flex flex-col items-center gap-1 text-white" onClick={() => { setActiveId(reel.id); if (window.matchMedia('(max-width: 1023px)').matches) setCommentOpen(true); }} type="button">
                      <span className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110">
                        <MessageCircle className="size-5" />
                      </span>
                      <span className="text-[10px] font-black drop-shadow">{compactCount(stats.commentCount)}</span>
                    </button>

                    <button className="group flex flex-col items-center gap-1 text-white" onClick={() => void sendInteraction('favorite', reel)} type="button">
                      <span className={`flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110 ${stats.favorited ? 'text-lime-300' : 'text-white'}`}>
                        <Bookmark className={`size-5 ${stats.favorited ? 'fill-lime-300' : ''}`} />
                      </span>
                      <span className="text-[9px] font-bold drop-shadow">{isSwahili ? 'Hifadhi' : 'Save'}</span>
                    </button>

                    <button className="group flex flex-col items-center gap-1 text-white" onClick={() => void shareReel(reel)} type="button">
                      <span className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110">
                        <Share2 className="size-5" />
                      </span>
                      <span className="text-[9px] font-bold drop-shadow">{isSwahili ? 'Shiriki' : 'Share'}</span>
                    </button>

                    <button className="group flex flex-col items-center gap-1 text-white" disabled={downloadBusy} onClick={() => void downloadReel(reel)} type="button">
                      <span className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110">
                        {downloadBusy ? <LoaderCircle className="size-5 animate-spin" /> : <ArrowDownToLine className="size-5" />}
                      </span>
                      <span className="text-[9px] font-bold drop-shadow">{isSwahili ? 'Pakua' : 'Download'}</span>
                    </button>
                  </div>

                  <div className="absolute bottom-0 left-0 right-[82px] z-10 space-y-3 p-4 pb-5 sm:p-5 sm:pb-6">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-lime-200/25 bg-lime-300/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.15em] text-lime-200 backdrop-blur">
                        <Sparkles className="size-3" /> {isSwahili ? 'Bidhaa ya chuo' : 'Campus find'}
                      </span>
                      {reel.universityName && (
                        <span className="max-w-[46%] truncate rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[8px] font-bold text-white/85 backdrop-blur">{reel.universityName}</span>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <Link className="min-w-0 text-sm font-black text-white drop-shadow-lg hover:underline" href={`/seller/${encodeURIComponent(reel.sellerUsername)}`}>@{reel.sellerUsername}</Link>
                      <span className="text-[9px] text-white/65">· {relativeTime(reel.createdAt, isSwahili)}</span>
                    </div>
                    <div>
                      <h2 className="line-clamp-2 text-xl font-black leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,.65)] sm:text-2xl">{reel.listingTitle}</h2>
                      {reel.caption && <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-5 text-white/90 drop-shadow">{reel.caption}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-lime-200/25 bg-lime-300/15 px-3 py-1.5 text-sm font-black text-lime-200 shadow-lg backdrop-blur-xl">{formatPrice(reel.priceTsh)}</span>
                      <Link className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[10px] font-black text-slate-950 shadow-xl transition hover:-translate-y-0.5 hover:bg-lime-200" href={`/listing/${reel.listingId}`}>
                        <ShoppingBag className="size-3.5" /> {isSwahili ? 'Angalia bidhaa' : 'View product'}
                      </Link>
                    </div>
                    <div className="flex items-center gap-3 text-[9px] font-semibold text-white/75">
                      <span className="inline-flex items-center gap-1"><span className="size-1.5 animate-pulse rounded-full bg-rose-400" /> {compactCount(stats.viewCount)} {isSwahili ? 'watazamaji' : 'views'}</span>
                      <span>{compactCount(stats.followerCount)} {isSwahili ? 'followers' : 'followers'}</span>
                      <span>{isSwahili ? 'Live · husasishwa kila sekunde chache' : 'Live · refreshes every few seconds'}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {shareMessage && <div className="mt-3 rounded-xl border border-divider bg-surface px-4 py-2.5 text-center text-xs font-bold text-ink shadow-sm">{shareMessage}</div>}
      </section>

      <aside className="hidden h-full min-h-0 flex-col border-l border-white/10 bg-[#0d0e13] px-5 py-7 lg:flex">
        <div className="flex items-center justify-between border-b border-white/10 pb-5">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#f7d94c]">SHORTS COMMUNITY</p>
            <h2 className="mt-1 text-lg font-black text-white">{isSwahili ? 'Maoni ya video' : 'Video comments'}</h2>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white/70">{compactCount(activeStats.commentCount)}</span>
        </div>
        {activeReel ? (
          <>
            <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-white/45">{isSwahili ? 'Bidhaa kwenye video' : 'Featured product'}</p>
              <h3 className="mt-2 line-clamp-2 text-sm font-black leading-5 text-white">{activeReel.listingTitle}</h3>
              <p className="mt-2 text-base font-black text-[#f7d94c]">{formatPrice(activeReel.priceTsh)}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Link className="min-w-0 truncate text-[11px] font-bold text-white/70 hover:text-white" href={`/seller/${encodeURIComponent(activeReel.sellerUsername)}`}>@{activeReel.sellerUsername}</Link>
                <Link className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#f7d94c] px-3 py-2 text-[10px] font-black text-slate-950 transition hover:bg-[#ffe879]" href={`/listing/${activeReel.listingId}`}><ShoppingBag className="size-3.5" />{isSwahili ? 'Angalia bidhaa' : 'View product'}</Link>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between">
              <h3 className="text-xs font-black text-white">{isSwahili ? 'Mazungumzo' : 'Discussion'}</h3>
              <span className="text-[10px] text-white/45">{isSwahili ? 'Husasishwa moja kwa moja' : 'Live updates'}</span>
            </div>
            <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              {(activeStats.comments ?? []).length ? (activeStats.comments ?? []).map((comment) => (
                <article className="flex items-start gap-3" key={comment.id}>
                  <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-white/60">
                    {comment.profileImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="" className="size-full object-cover" src={comment.profileImageUrl} />
                    ) : <UserRound className="size-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><p className="text-[11px] font-black text-white">@{comment.username}</p><span className="text-[9px] text-white/40">{relativeTime(comment.createdAt, isSwahili)}</span></div>
                    <p className="mt-1 break-words text-xs leading-5 text-white/75">{comment.body}</p>
                  </div>
                </article>
              )) : (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                  <MessageCircle className="size-8 text-white/25" />
                  <p className="mt-3 text-xs font-bold text-white">{isSwahili ? 'Anza mazungumzo' : 'Start the conversation'}</p>
                  <p className="mt-1 max-w-[220px] text-[10px] leading-5 text-white/45">{isSwahili ? 'Kuwa wa kwanza kutoa maoni kwenye video hii.' : 'Be the first to comment on this video.'}</p>
                </div>
              )}
            </div>
            <form className="mt-4 flex items-center gap-2 border-t border-white/10 pt-4" onSubmit={postComment}>
              <input className="h-11 min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.06] px-4 text-xs text-white outline-none placeholder:text-white/35 focus:border-[#f7d94c]" maxLength={500} onChange={(event) => setCommentDraft(event.target.value)} placeholder={isSwahili ? 'Andika maoni…' : 'Add a comment…'} value={commentDraft} />
              <button className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#f7d94c] text-slate-950 transition hover:bg-[#ffe879] disabled:opacity-40" disabled={!commentDraft.trim() || postingComment} type="submit">{postingComment ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}</button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <MessageCircle className="size-10 text-white/20" />
            <p className="mt-4 text-sm font-black text-white">{isSwahili ? 'Chagua video' : 'Choose a video'}</p>
            <p className="mt-2 max-w-[240px] text-xs leading-5 text-white/45">{isSwahili ? 'Maoni na taarifa za bidhaa zitaonekana hapa.' : 'Comments and product details will appear here.'}</p>
          </div>
        )}
      </aside>


      {commentOpen && activeReel && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4 lg:hidden" onClick={() => setCommentOpen(false)}>
          <section
            aria-label={isSwahili ? 'Maoni ya Shorts' : 'Shorts comments'}
            aria-modal="true"
            className="flex max-h-[82svh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-divider bg-white shadow-2xl sm:rounded-[28px]"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="flex items-center justify-between border-b border-divider px-5 py-4">
              <div>
                <h2 className="text-sm font-black text-ink">{isSwahili ? 'Maoni' : 'Comments'} · {compactCount(activeStats.commentCount)}</h2>
                <p className="mt-0.5 text-[10px] text-ink-muted">{isSwahili ? 'Maoni husasishwa moja kwa moja.' : 'Comments update live.'}</p>
              </div>
              <button aria-label={isSwahili ? 'Funga' : 'Close'} className="flex size-9 items-center justify-center rounded-full bg-canvas text-ink-muted" onClick={() => setCommentOpen(false)} type="button"><X className="size-5" /></button>
            </div>
            <div className="min-h-[180px] flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {(activeStats.comments ?? []).length ? (activeStats.comments ?? []).map((comment) => (
                <article className="flex items-start gap-3" key={comment.id}>
                  <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-500">
                    {comment.profileImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="" className="size-full object-cover" src={comment.profileImageUrl} />
                    ) : <UserRound className="size-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><p className="text-[11px] font-black text-ink">@{comment.username}</p><span className="text-[9px] text-ink-muted">{relativeTime(comment.createdAt, isSwahili)}</span></div>
                    <p className="mt-1 break-words text-xs leading-5 text-slate-700">{comment.body}</p>
                  </div>
                </article>
              )) : (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                  <MessageCircle className="size-8 text-slate-300" />
                  <p className="mt-3 text-xs font-bold text-ink">{isSwahili ? 'Anza mazungumzo' : 'Start the conversation'}</p>
                  <p className="mt-1 text-[10px] text-ink-muted">{isSwahili ? 'Kuwa wa kwanza kutoa maoni kwenye video hii.' : 'Be the first to comment on this video.'}</p>
                </div>
              )}
            </div>
            <form className="flex items-center gap-2 border-t border-divider bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onSubmit={postComment}>
              <input
                className="h-11 min-w-0 flex-1 rounded-full border border-divider bg-canvas px-4 text-xs text-ink outline-none transition focus:border-brand-600 focus:bg-white"
                maxLength={500}
                onChange={(event) => setCommentDraft(event.target.value)}
                placeholder={isSwahili ? 'Andika maoni…' : 'Add a comment…'}
                value={commentDraft}
              />
              <button className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white shadow-md transition hover:bg-brand-800 disabled:opacity-40" disabled={!commentDraft.trim() || postingComment} type="submit">
                {postingComment ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
              </button>
            </form>
          </section>
        </div>
      )}

      {uploadOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <section aria-labelledby="reel-upload-title" aria-modal="true" className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-divider bg-white p-5 shadow-2xl sm:rounded-[28px]" role="dialog">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-700">CHUOBASKET SHORTS</p>
                <h2 className="mt-1 text-xl font-black text-ink" id="reel-upload-title">{isSwahili ? 'Tuma video ya bidhaa' : 'Post a product video'}</h2>
                <p className="mt-1 text-xs text-ink-muted">{isSwahili ? 'Video itaonekana kwenye Shorts na itaunganishwa na profile yako.' : 'Your video will appear in Shorts and link to your seller profile.'}</p>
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

              <div className="flex gap-2 pt-1">
                <button className="flex-1 rounded-xl border border-divider px-4 py-3 text-sm font-bold text-ink" onClick={() => setUploadOpen(false)} type="button">{isSwahili ? 'Ghairi' : 'Cancel'}</button>
                <button className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={!videoFile || !listingId || uploading || Boolean(durationError) || ownedListings.length === 0} type="submit">
                  {uploading ? <><LoaderCircle className="size-4 animate-spin" />{isSwahili ? 'Inapakia…' : 'Uploading…'}</> : <><Plus className="size-4" />{isSwahili ? 'Chapisha video' : 'Publish video'}</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
