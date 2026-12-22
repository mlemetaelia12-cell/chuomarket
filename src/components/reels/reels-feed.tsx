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
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import {
  ArrowDownToLine,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Bookmark,
  Check,
  Clapperboard,
  Heart,
  LoaderCircle,
  MessageCircle,
  MoreVertical,
  Plus,
  Send,
  Share2,
  ShoppingBag,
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
  parentCommentId: string | null;
  createdAt: string;
  username: string;
  profileImageUrl: string | null;
  likeCount: number;
  liked: boolean;
};

type ReelCommentNode = ReelComment & { replies: ReelCommentNode[] };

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

type HeartBurst = { id: number; reelId: string; x: number; y: number };

type Props = {
  canUpload: boolean;
  initialReelId?: string | null;
  locale: string;
  viewerAvatarUrl?: string | null;
  viewerName?: string | null;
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

// Auto-generated seller handles carry a random hex suffix, e.g.
// `buildwebtz_45e1fd7712`. Strip the machine-generated tail and title-case the
// readable stem so the video overlay shows `Buildwebtz` instead of the raw id.
// Normal handles such as `juma_udsm` stay readable as `Juma Udsm`.
function formatCreatorName(username: string) {
  const segments = username.split('_').map((part) => part.trim()).filter(Boolean);
  if (segments.length === 0) return username;
  const tail = segments[segments.length - 1];
  const looksLikeGeneratedId = segments.length > 1 && /^[0-9a-f]{8,}$/i.test(tail);
  const stem = (looksLikeGeneratedId ? segments.slice(0, -1) : segments).join(' ');
  return stem
    .split(/[\s.-]+/).filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ') || username;
}

// Seed data and import scripts sometimes leave placeholder listing titles in
// place. Never surface those on the video overlay or the featured panel.
const PLACEHOLDER_PRODUCT_TITLES = new Set(['title', 'your product', 'product', 'untitled', 'draft', 'test', 'sample']);

function isPlaceholderTitle(title: string) {
  return PLACEHOLDER_PRODUCT_TITLES.has(title.trim().toLowerCase());
}

function productDisplayName(title: string, fallback: string) {
  const clean = title.trim();
  return clean.length > 0 && !isPlaceholderTitle(clean) ? clean : fallback;
}

function compactCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(0)}K`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function formatVideoTime(value: number) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function relativeTime(value: string, sw: boolean) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return sw ? 'sasa hivi' : 'just now';
  if (seconds < 3600) return sw ? `dakika ${Math.floor(seconds / 60)} zilizopita` : `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return sw ? `saa ${Math.floor(seconds / 3600)} zilizopita` : `${Math.floor(seconds / 3600)}h ago`;
  return sw ? `siku ${Math.floor(seconds / 86400)} zilizopita` : `${Math.floor(seconds / 86400)}d ago`;
}

export function ReelsFeed({ canUpload, initialReelId = null, locale, viewerAvatarUrl = null, viewerName = null }: Props) {
  const router = useRouter();
  const isSwahili = locale === 'sw';
  const productFallbackLabel = isSwahili ? 'Bidhaa ya chuo' : 'Campus product';
  const campusFallbackLabel = isSwahili ? 'Chuo' : 'Campus';
  const [reels, setReels] = useState<Reel[]>([]);
  const [engagement, setEngagement] = useState<Record<string, Engagement>>({});
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [activeTab, setActiveTab] = useState<'for-you' | 'following' | 'saved'>('for-you');
  const [commentOpen, setCommentOpen] = useState(false);
  const [desktopCommentsOpen, setDesktopCommentsOpen] = useState(true);
  const [commentDraft, setCommentDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<ReelComment | null>(null);
  const [commentSort, setCommentSort] = useState<'newest' | 'popular'>('newest');
  const [stackMenuId, setStackMenuId] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);
  const [interactionBusy, setInteractionBusy] = useState<string | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [pausedIds, setPausedIds] = useState<Set<string>>(() => new Set());
  const [isDesktop, setIsDesktop] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedVideoIds, setFailedVideoIds] = useState<Set<string>>(() => new Set());
  const [bufferingIds, setBufferingIds] = useState<Set<string>>(() => new Set());
  const [playbackTimes, setPlaybackTimes] = useState<Record<string, { currentTime: number; duration: number }>>({});
  const [heartBursts, setHeartBursts] = useState<HeartBurst[]>([]);
  const [cleanMode, setCleanMode] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [dataSaver, setDataSaver] = useState(false);
  const [holding2x, setHolding2x] = useState(false);
  const [scrubInfo, setScrubInfo] = useState<{ reelId: string; time: number; ratio: number } | null>(null);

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
  const ambientVideoRef = useRef<HTMLVideoElement>(null);
  const activeIdRef = useRef<string | null>(null);
  const pausedIdsRef = useRef<Set<string>>(new Set());
  const swipeGestureRef = useRef<{
    pointerId: number;
    startY: number;
    startX: number;
    startAt: number;
  } | null>(null);
  const suppressVideoClickUntilRef = useRef(0);
  const longPressTimerRef = useRef<number | null>(null);
  const speedHoldTimerRef = useRef<number | null>(null);
  const pendingTapTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ reelId: string; at: number; x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const speedHoldTriggeredRef = useRef(false);
  const heartSequenceRef = useRef(0);
  const wheelAccumulatorRef = useRef(0);
  const wheelLockUntilRef = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef(new Map<string, number>());
  const watchRef = useRef(new Map<string, {
    sessionId: string;
    lastTime: number;
    watchDurationMs: number;
  }>());
  const keyboardActionsRef = useRef({ togglePause, toggleMute, moveToReel, triggerHeartBurst });
  const keyboardStateRef = useRef({ activeId, activeIndex: 0 });

  const localVideoUrl = useMemo(
    () => (videoFile ? URL.createObjectURL(videoFile) : ''),
    [videoFile],
  );

  const activeReel = reels.find((reel) => reel.id === activeId) ?? null;
  const activeStats = activeId ? engagement[activeId] ?? EMPTY_ENGAGEMENT : EMPTY_ENGAGEMENT;
  const activeVideoHeight = commentOpen && !isDesktop ? 45 : 100;

  const visibleReels = useMemo(() => {
    if (activeTab === 'saved') return reels.filter((reel) => engagement[reel.id]?.favorited);
    if (activeTab === 'following') return reels.filter((reel) => engagement[reel.id]?.following);
    return reels;
  }, [activeTab, engagement, reels]);
  const activeIndex = Math.max(0, visibleReels.findIndex((reel) => reel.id === activeId));
  keyboardActionsRef.current = { togglePause, toggleMute, moveToReel, triggerHeartBurst };
  keyboardStateRef.current = { activeId, activeIndex };

  // Keep the active playback decision independent from React render/effect timing.
  // A delayed play() completion must never restart a reel the viewer has swiped away from.
  const tryPlayReel = useCallback((reelId: string, video: HTMLVideoElement) => {
    if (activeIdRef.current !== reelId || pausedIdsRef.current.has(reelId)) {
      video.pause();
      return;
    }

    video.muted = muted;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      if (video.networkState === HTMLMediaElement.NETWORK_EMPTY) video.load();
      return;
    }
    if (!video.paused && !video.ended) return;

    void video.play().then(() => {
      if (activeIdRef.current !== reelId || pausedIdsRef.current.has(reelId)) {
        video.pause();
      }
    }).catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      // Surface blocked or failed playback with a retry control instead of a frozen frame.
      setFailedVideoIds((current) => new Set(current).add(reelId));
    });
  }, [muted]);

  function pulseHaptic() {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  }

  function toggleCleanMode() {
    setCleanMode((current) => !current);
    setCommentOpen(false);
    pulseHaptic();
  }

  function triggerHeartBurst(reelId: string, clientX: number, clientY: number) {
    const bounds = feedRef.current?.getBoundingClientRect();
    const x = bounds?.width ? Math.max(4, Math.min(96, ((clientX - bounds.left) / bounds.width) * 100)) : 50;
    const y = bounds?.height ? Math.max(8, Math.min(90, ((clientY - bounds.top) / bounds.height) * 100)) : 50;
    setHeartBursts((current) => [...current.slice(-7), { id: ++heartSequenceRef.current, reelId, x, y }]);
    const reel = reels.find((item) => item.id === reelId);
    if (reel && !engagement[reelId]?.liked) void sendInteraction('like', reel);
  }

  const commentTree = useMemo(() => {
    const rows = activeStats.comments ?? [];
    const nodes = new Map<string, ReelCommentNode>();
    rows.forEach((comment) => nodes.set(comment.id, { ...comment, replies: [] }));

    const roots: ReelCommentNode[] = [];
    nodes.forEach((node) => {
      const parent = node.parentCommentId ? nodes.get(node.parentCommentId) : undefined;
      if (parent) parent.replies.push(node);
      else roots.push(node);
    });

    const sortRows = (items: ReelCommentNode[]) => items.sort((a, b) => (
      commentSort === 'popular'
        ? b.likeCount - a.likeCount || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ));
    sortRows(roots);
    nodes.forEach((node) => sortRows(node.replies));
    return roots;
  }, [activeStats.comments, commentSort]);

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
      setActiveId(
        (initialReelId && rows.some((reel) => reel.id === initialReelId)
          ? initialReelId
          : rows[0]?.id) ?? null,
      );
      setPausedIds(new Set());
      setFailedVideoIds(new Set());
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
    activeIdRef.current = activeId;
    pausedIdsRef.current = pausedIds;
  }, [activeId, pausedIds]);

  useEffect(() => {
    if (visibleReels.length === 0) {
      if (activeId !== null) setActiveId(null);
      return;
    }
    if (!activeId || !visibleReels.some((reel) => reel.id === activeId)) {
      setActiveId(visibleReels[0].id);
    }
  }, [activeId, visibleReels]);

  useEffect(() => {
    videoRefs.current.forEach((video, id) => {
      if (id === activeId && !pausedIds.has(id)) {
        tryPlayReel(id, video);
      } else {
        video.pause();
        video.playbackRate = 1;
      }
    });
  }, [activeId, pausedIds, visibleReels, tryPlayReel]);

  useEffect(() => {
    if (!isDesktop || dataSaver || !activeId) return;
    const activeVideo = videoRefs.current.get(activeId);
    const ambient = ambientVideoRef.current;
    if (!activeVideo || !ambient) return;
    const syncAmbient = () => {
      if (Math.abs(ambient.currentTime - activeVideo.currentTime) > 0.45 && !ambient.seeking) {
        try { ambient.currentTime = activeVideo.currentTime; } catch { /* Wait for metadata. */ }
      }
      ambient.playbackRate = activeVideo.playbackRate;
      if (activeVideo.paused) ambient.pause();
      else void ambient.play().catch(() => undefined);
    };
    syncAmbient();
    activeVideo.addEventListener('timeupdate', syncAmbient);
    activeVideo.addEventListener('play', syncAmbient);
    activeVideo.addEventListener('pause', syncAmbient);
    activeVideo.addEventListener('seeked', syncAmbient);
    return () => {
      activeVideo.removeEventListener('timeupdate', syncAmbient);
      activeVideo.removeEventListener('play', syncAmbient);
      activeVideo.removeEventListener('pause', syncAmbient);
      activeVideo.removeEventListener('seeked', syncAmbient);
      ambient.pause();
    };
  }, [activeId, isDesktop, dataSaver]);

  useEffect(() => {
    if (!activeId) return;
    const includeComments = commentOpen || (isDesktop && desktopCommentsOpen);
    void refreshEngagement(activeId, includeComments);
    const timer = window.setInterval(() => {
      void refreshEngagement(activeId, includeComments);
    }, includeComments ? 4500 : 3000);
    return () => window.clearInterval(timer);
  }, [activeId, commentOpen, desktopCommentsOpen, isDesktop, refreshEngagement]);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return target.isContentEditable || Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      const state = keyboardStateRef.current;
      const actions = keyboardActionsRef.current;
      if (event.key === 'ArrowRight') {
        if (!event.repeat && state.activeId) {
          const video = videoRefs.current.get(state.activeId);
          if (video) video.playbackRate = 2;
          setHolding2x(true);
        }
        event.preventDefault();
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        actions.moveToReel(state.activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        if (state.activeId) actions.togglePause(state.activeId);
      } else if (key === 'm') {
        if (state.activeId) actions.toggleMute(state.activeId);
      } else if (key === 'l') {
        if (state.activeId) actions.triggerHeartBurst(state.activeId, window.innerWidth / 2, window.innerHeight / 2);
      } else if (key === 'c') {
        if (window.matchMedia('(min-width: 1024px)').matches) {
          setDesktopCommentsOpen((current) => !current);
        } else {
          setCommentOpen((current) => !current);
        }
      }
    };
    const resetSpeed = () => {
      const currentId = keyboardStateRef.current.activeId;
      if (currentId) {
        const video = videoRefs.current.get(currentId);
        if (video) video.playbackRate = 1;
      }
      setHolding2x(false);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') resetSpeed();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', resetSpeed);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', resetSpeed);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (pendingTapTimerRef.current !== null) window.clearTimeout(pendingTapTimerRef.current);
      if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
      if (speedHoldTimerRef.current !== null) window.clearTimeout(speedHoldTimerRef.current);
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
    } catch (error) {
      const code = error instanceof Error ? error.message : 'upload_failed';
      const messages: Record<string, [string, string]> = {
        r2_upload_failed: ['Video haikuweza kuhifadhiwa kwenye R2. Kagua muunganisho kisha ujaribu tena.', 'The video could not be uploaded to R2. Check your connection and try again.'],
        published_listing_required: ['Chagua bidhaa yako iliyochapishwa.', 'Choose one of your published products.'],
        storage_not_configured: ['R2 haijaunganishwa kwenye mazingira haya.', 'R2 is not configured in this environment.'],
        rate_limited: ['Umefikia kikomo cha video 2 ndani ya saa 24. Video isiyofanikiwa haipaswi kuhesabiwa.', 'You have reached the limit of 2 published videos within 24 hours. Failed uploads do not count.'],
        upload_attempts_limited: ['Umefanya majaribio mengi ya kupakia video. Jaribu tena baada ya muda.', 'Too many upload attempts. Please try again later.'],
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
      if (action === 'like' || action === 'favorite') pulseHaptic();
    } catch {
      void refreshEngagement(reel.id, commentOpen && reel.id === activeId);
    } finally {
      setInteractionBusy(null);
    }
  }

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = commentDraft.trim();
    if (!activeReel || !draft || postingComment) return;
    if (!canUpload) {
      router.push('/login');
      return;
    }
    const reelId = activeReel.id;
    const replyTarget = replyingTo;
    const parentId = replyTarget?.id ?? null;
    const tempId = `optimistic-${Date.now()}`;
    const optimisticComment: ReelCommentNode = {
      id: tempId,
      body: draft,
      parentCommentId: parentId,
      createdAt: new Date().toISOString(),
      username: viewerName ?? (isSwahili ? 'Wewe' : 'You'),
      profileImageUrl: viewerAvatarUrl ?? null,
      likeCount: 0,
      liked: false,
      replies: [],
    };

    setPostingComment(true);
    // Show the comment instantly; the POST response (or a rollback below)
    // reconciles the optimistic row with server state.
    setEngagement((current) => {
      const entry = current[reelId] ?? EMPTY_ENGAGEMENT;
      return {
        ...current,
        [reelId]: {
          ...entry,
          commentCount: entry.commentCount + 1,
          comments: [...(entry.comments ?? []), optimisticComment],
        },
      };
    });
    setCommentDraft('');
    setReplyingTo(null);
    try {
      const response = await fetch(`/api/reels/${reelId}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'comment',
          body: draft,
          parentCommentId: parentId,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'comment_failed');
      setEngagement((current) => ({ ...current, [reelId]: data as Engagement }));
    } catch {
      // Roll the optimistic comment back and restore the draft for a retry.
      setEngagement((current) => {
        const entry = current[reelId] ?? EMPTY_ENGAGEMENT;
        return {
          ...current,
          [reelId]: {
            ...entry,
            commentCount: Math.max(0, entry.commentCount - 1),
            comments: (entry.comments ?? []).filter((comment) => comment.id !== tempId),
          },
        };
      });
      setCommentDraft(draft);
      setReplyingTo(replyTarget);
    } finally {
      setPostingComment(false);
    }
  }

  async function markNotInterested(reel: Reel) {
    if (!canUpload) {
      router.push('/login');
      return;
    }
    try {
      const response = await fetch(`/api/reels/${reel.id}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'not-interested' }),
      });
      if (!response.ok) throw new Error('feedback_failed');
      const currentIndex = visibleReels.findIndex((item) => item.id === reel.id);
      const nextReel = visibleReels[currentIndex + 1];
      setReels((current) => current.filter((item) => item.id !== reel.id));
      setActiveId(nextReel?.id ?? null);
      setShareMessage(isSwahili ? 'Tutaonyesha video chache zinazofanana.' : 'We will show fewer videos like this.');
      window.setTimeout(() => setShareMessage(''), 2400);
    } catch {
      setShareMessage(isSwahili ? 'Imeshindikana kuhifadhi chaguo lako.' : 'Could not save your preference.');
      window.setTimeout(() => setShareMessage(''), 2400);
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

  function trackWatchProgress(reelId: string, video: HTMLVideoElement) {
    let session = watchRef.current.get(reelId);
    if (!session) {
      session = { sessionId: crypto.randomUUID(), lastTime: video.currentTime, watchDurationMs: 0 };
      watchRef.current.set(reelId, session);
      return;
    }
    const delta = video.currentTime - session.lastTime;
    // Ignore seeks and large timer gaps; count only plausible playback progress.
    if (delta > 0 && delta <= 2 && !video.paused) {
      session.watchDurationMs = Math.min(60000, session.watchDurationMs + Math.round(delta * 1000));
    }
    session.lastTime = video.currentTime;
  }

  function flushWatch(reelId: string, completed = false) {
    const session = watchRef.current.get(reelId);
    if (!session) return;
    watchRef.current.delete(reelId);
    if (session.watchDurationMs < 500 && !completed) return;
    const video = videoRefs.current.get(reelId);
    const durationMs = video && Number.isFinite(video.duration)
      ? Math.round(video.duration * 1000)
      : 0;
    const completion = completed || (durationMs > 0 && session.watchDurationMs >= durationMs * 0.9);
    void fetch(`/api/reels/${reelId}/engagement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        action: 'watch',
        sessionId: session.sessionId,
        watchDurationMs: session.watchDurationMs,
        completion,
        skipped: !completion && session.watchDurationMs < 3000,
      }),
    }).catch(() => undefined);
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

  async function toggleCommentLike(comment: ReelComment) {
    if (!activeReel || interactionBusy) return;
    if (!canUpload) {
      router.push('/login');
      return;
    }

    setInteractionBusy(`comment-like:${comment.id}`);
    try {
      const response = await fetch(`/api/reels/${activeReel.id}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'comment-like', commentId: comment.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 428) router.push('/login');
        throw new Error(data.error || 'comment_like_failed');
      }
      setEngagement((current) => ({ ...current, [activeReel.id]: data as Engagement }));
    } catch {
      void refreshEngagement(activeReel.id, true);
    } finally {
      setInteractionBusy(null);
    }
  }

  function renderComment(comment: ReelCommentNode, tone: 'dark' | 'light', depth = 0): ReactNode {
    const dark = tone === 'dark';
    const busy = interactionBusy === `comment-like:${comment.id}`;
    return (
      <article className={depth > 0 ? (dark ? 'ml-5 border-l border-white/10 pl-3' : 'ml-5 border-l border-slate-200 pl-3') : ''} key={comment.id}>
        <div className="flex items-start gap-2.5">
          <div className={`flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full ${dark ? 'bg-white/10 text-white/60' : 'bg-slate-100 text-slate-500'}`}>
            {comment.profileImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" className="size-full object-cover" src={comment.profileImageUrl} />
            ) : <UserRound className="size-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className={`text-[11px] font-black ${dark ? 'text-white' : 'text-ink'}`}>@{comment.username}</p>
              <span className={`text-[9px] ${dark ? 'text-white/40' : 'text-ink-muted'}`}>{relativeTime(comment.createdAt, isSwahili)}</span>
            </div>
            <p className={`mt-1 break-words text-xs leading-5 ${dark ? 'text-white/80' : 'text-slate-700'}`}>{comment.body}</p>
            <div className="mt-1.5 flex items-center gap-4">
              <button
                aria-label={comment.liked ? (isSwahili ? 'Ondoa like' : 'Unlike comment') : (isSwahili ? 'Like maoni' : 'Like comment')}
                className={`inline-flex items-center gap-1 text-[10px] font-semibold transition ${comment.liked ? 'text-rose-500' : (dark ? 'text-white/55 hover:text-white' : 'text-slate-500 hover:text-ink')}`}
                disabled={busy}
                onClick={() => void toggleCommentLike(comment)}
                type="button"
              >
                <Heart className={`size-3.5 ${comment.liked ? 'fill-current' : ''}`} />
                {comment.likeCount > 0 ? compactCount(comment.likeCount) : (isSwahili ? 'Penda' : 'Like')}
              </button>
              <button
                className={`inline-flex items-center gap-1 text-[10px] font-semibold ${dark ? 'text-white/55 hover:text-white' : 'text-slate-500 hover:text-ink'}`}
                onClick={() => {
                  setReplyingTo(comment);
                }}
                type="button"
              >
                <MessageCircle className="size-3.5" /> {isSwahili ? 'Jibu' : 'Reply'}
              </button>
            </div>
          </div>
        </div>
        {comment.replies.length > 0 && (
          <div className="mt-3 space-y-3">
            {comment.replies.map((reply) => renderComment(reply, tone, depth + 1))}
          </div>
        )}
      </article>
    );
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

  function moveToReel(index: number) {
    const nextReel = visibleReels[index];
    if (nextReel) setActiveId(nextReel.id);
    setDragOffset(0);
    setIsDragging(false);
  }

  function clearPressTimers() {
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
    if (speedHoldTimerRef.current !== null) window.clearTimeout(speedHoldTimerRef.current);
    longPressTimerRef.current = null;
    speedHoldTimerRef.current = null;
  }

  function handleFeedPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, [role="button"]')) return;
    // Any tap outside the action-stack menu dismisses it.
    if (stackMenuId && !target.closest('[data-stack-menu]')) setStackMenuId(null);

    swipeGestureRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startX: event.clientX,
      startAt: event.timeStamp,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    longPressTriggeredRef.current = false;
    speedHoldTriggeredRef.current = false;

    if (target.closest('[data-reel-video]')) {
      const bounds = event.currentTarget.getBoundingClientRect();
      const nearEdge = event.clientX - bounds.left < bounds.width * 0.22
        || bounds.right - event.clientX < bounds.width * 0.22;
      if (nearEdge) {
        speedHoldTimerRef.current = window.setTimeout(() => {
          speedHoldTriggeredRef.current = true;
          const video = activeId ? videoRefs.current.get(activeId) : null;
          if (video) video.playbackRate = 2;
          setHolding2x(true);
        }, 260);
      } else {
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTriggeredRef.current = true;
          suppressVideoClickUntilRef.current = Date.now() + 700;
          toggleCleanMode();
        }, 560);
      }
    }
  }

  function handleFeedPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = swipeGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const deltaY = event.clientY - gesture.startY;
    const deltaX = event.clientX - gesture.startX;
    if (Math.abs(deltaY) > 8 || Math.abs(deltaX) > 8) clearPressTimers();
    if (Math.abs(deltaX) > 28 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      swipeGestureRef.current = null;
      setDragOffset(0);
      setIsDragging(false);
      return;
    }

    if (Math.abs(deltaY) > 4) {
      event.preventDefault();
      setIsDragging(true);
      const pullingPastEnd = (activeIndex === 0 && deltaY > 0)
        || (activeIndex === visibleReels.length - 1 && deltaY < 0);
      setDragOffset(deltaY * (pullingPastEnd ? 0.3 : 1.5));
    }
  }

  function handleFeedPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = swipeGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    swipeGestureRef.current = null;
    clearPressTimers();

    const wasLongPress = longPressTriggeredRef.current;
    const wasSpeedHold = speedHoldTriggeredRef.current;
    longPressTriggeredRef.current = false;
    speedHoldTriggeredRef.current = false;
    if (wasSpeedHold) {
      const video = activeId ? videoRefs.current.get(activeId) : null;
      if (video) video.playbackRate = 1;
      setHolding2x(false);
    }

    const distance = event.clientY - gesture.startY;
    const elapsed = Math.max(1, event.timeStamp - gesture.startAt);
    const velocity = (distance / elapsed) * 1000;
    const usedGesture = Math.abs(distance) > 8 || Math.abs(event.clientX - gesture.startX) > 8;
    suppressVideoClickUntilRef.current = Date.now() + 450;

    if (wasLongPress || wasSpeedHold) {
      setDragOffset(0);
      setIsDragging(false);
      return;
    }

    const fastSwipe = Math.abs(velocity) > 300;
    const shouldChangeReel = Math.abs(distance) >= 24 || fastSwipe;
    if (shouldChangeReel) {
      if (pendingTapTimerRef.current !== null) window.clearTimeout(pendingTapTimerRef.current);
      pendingTapTimerRef.current = null;
      lastTapRef.current = null;
      const direction = fastSwipe ? Math.sign(velocity) : Math.sign(distance);
      if (direction < 0) moveToReel(activeIndex + 1);
      else if (direction > 0) moveToReel(activeIndex - 1);
    } else {
      setDragOffset(0);
      setIsDragging(false);
      if (!usedGesture && activeId) {
        const now = Date.now();
        const previous = lastTapRef.current;
        const isDoubleTap = previous?.reelId === activeId
          && now - previous.at <= 300
          && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 52;
        if (isDoubleTap) {
          if (pendingTapTimerRef.current !== null) window.clearTimeout(pendingTapTimerRef.current);
          pendingTapTimerRef.current = null;
          lastTapRef.current = null;
          triggerHeartBurst(activeId, event.clientX, event.clientY);
        } else {
          if (pendingTapTimerRef.current !== null) window.clearTimeout(pendingTapTimerRef.current);
          lastTapRef.current = { reelId: activeId, at: now, x: event.clientX, y: event.clientY };
          const tappedReelId = activeId;
          pendingTapTimerRef.current = window.setTimeout(() => {
            togglePause(tappedReelId);
            pendingTapTimerRef.current = null;
            lastTapRef.current = null;
          }, 300);
        }
      }
    }
  }

  function handleFeedPointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (swipeGestureRef.current?.pointerId !== event.pointerId) return;
    swipeGestureRef.current = null;
    clearPressTimers();
    if (speedHoldTriggeredRef.current) {
      const video = activeId ? videoRefs.current.get(activeId) : null;
      if (video) video.playbackRate = 1;
      setHolding2x(false);
    }
    speedHoldTriggeredRef.current = false;
    longPressTriggeredRef.current = false;
    setDragOffset(0);
    setIsDragging(false);
  }

  function handleFeedWheel(event: ReactWheelEvent<HTMLDivElement>) {
    wheelAccumulatorRef.current += event.deltaY;
    if (Math.abs(wheelAccumulatorRef.current) < 24) return;
    const now = Date.now();
    if (now < wheelLockUntilRef.current) return;

    const direction = Math.sign(wheelAccumulatorRef.current);
    wheelAccumulatorRef.current = 0;
    wheelLockUntilRef.current = now + 280;
    moveToReel(activeIndex + direction);
  }

  function retryVideo(reelId: string) {
    setFailedVideoIds((current) => {
      const next = new Set(current);
      next.delete(reelId);
      return next;
    });
    const video = videoRefs.current.get(reelId);
    if (!video) return;
    video.pause();
    video.load();
    if (reelId === activeId) {
      window.requestAnimationFrame(() => tryPlayReel(reelId, video));
    }
  }

  return (
    <div className={`fixed inset-0 z-[70] grid h-[100dvh] w-full grid-cols-1 overflow-hidden bg-[#08090e] text-white ${desktopCommentsOpen ? "lg:grid-cols-[220px_minmax(0,1fr)_360px]" : "lg:grid-cols-[220px_minmax(0,1fr)]"}`}>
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

      <section className={`relative flex h-full min-w-0 justify-center ${commentOpen && !isDesktop ? 'items-start' : 'items-center'}`}>
        {isDesktop && activeReel && !dataSaver && (
          <div aria-hidden="true" className="shorts-ambient-glow pointer-events-none absolute left-1/2 top-1/2 hidden -z-0 h-[min(82vh,920px)] w-[min(46vw,560px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[36px] lg:block">
            <video autoPlay className="size-full object-cover" loop muted playsInline preload="metadata" ref={ambientVideoRef} src={activeReel.videoUrl} />
          </div>
        )}
        <header className="absolute left-0 right-0 top-0 z-30 flex h-[calc(env(safe-area-inset-top)+46px)] items-center gap-2 px-3 pt-[env(safe-area-inset-top)] lg:hidden">
          <Link
            aria-label={isSwahili ? 'Rudi Home' : 'Back to home'}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/30 text-white backdrop-blur"
            href="/"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#f7d94c] text-slate-950">
            <ShoppingBag className="size-4" />
          </span>
          <span className="text-[11px] font-black tracking-[0.12em] text-white">CHUOBASKET</span>
          <span className="rounded-full border border-white/15 px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-white/70">SHORTS</span>
          <span className="flex-1" />
          <button
            aria-label={isSwahili ? 'Tuma video' : 'Post a video'}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f7d94c] text-slate-950 shadow-lg"
            onClick={() => void openUpload()}
            type="button"
          >
            <Plus className="size-4" />
          </button>
        </header>

        <nav
          aria-label={isSwahili ? 'Urambazaji wa Shorts' : 'Shorts navigation'}
          className="absolute left-0 right-0 z-30 flex items-center gap-4 overflow-x-auto px-4 py-2 lg:hidden"
          style={{ top: 'calc(env(safe-area-inset-top) + 46px)' }}
        >
          <Link className="shrink-0 text-[10px] font-black tracking-wider text-white/65" href="/">SOKO</Link>
          <Link className="shrink-0 text-[10px] font-black tracking-wider text-white/65" href="/community">JAMII</Link>
          <button
            aria-pressed={activeTab === 'following'}
            className={`relative shrink-0 py-1 text-[10px] font-black tracking-wider ${activeTab === 'following' ? 'text-[#f7d94c]' : 'text-white/65'}`}
            onClick={() => setActiveTab('following')}
            type="button"
          >
            FOLLOWING
            {activeTab === 'following' && <span className="absolute -bottom-1 left-0 right-0 h-0.5 rounded-full bg-[#f7d94c]" />}
          </button>
          <button
            aria-pressed={activeTab === 'for-you'}
            className={`relative shrink-0 py-1 text-[10px] font-black tracking-wider ${activeTab === 'for-you' ? 'text-[#f7d94c]' : 'text-white/65'}`}
            onClick={() => setActiveTab('for-you')}
            type="button"
          >
            FOR YOU
            {activeTab === 'for-you' && <span className="absolute -bottom-1 left-0 right-0 h-0.5 rounded-full bg-[#f7d94c]" />}
          </button>
          <button
            aria-label={isSwahili ? 'Video ulizohifadhi' : 'Saved videos'}
            aria-pressed={activeTab === 'saved'}
            className={`ml-auto flex size-7 shrink-0 items-center justify-center rounded-full ${activeTab === 'saved' ? 'text-[#f7d94c]' : 'text-white/65'}`}
            onClick={() => setActiveTab('saved')}
            type="button"
          >
            <Bookmark className="size-4" />
          </button>
        </nav>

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
            <h2 className="text-lg font-black text-ink">{activeTab === 'saved'
              ? (isSwahili ? 'Bado hujahifadhi video' : 'No saved videos yet')
              : activeTab === 'following'
                ? (isSwahili ? 'Bado hujafollow muuzaji' : 'No followed sellers yet')
                : (isSwahili ? 'Bado hakuna video' : 'No videos yet')}</h2>
            <p className="max-w-sm text-sm leading-6 text-ink-muted">{activeTab === 'saved'
              ? (isSwahili ? 'Gusa alama ya bookmark kwenye video ili kuihifadhi hapa.' : 'Tap the bookmark icon on a video to save it here.')
              : activeTab === 'following'
                ? (isSwahili ? 'Ukifollow wauzaji, video zao zitaonekana hapa.' : 'Videos from sellers you follow will appear here.')
                : (isSwahili ? 'Video za kwanza za bidhaa zitaonekana hapa. Kuwa wa kwanza kushare bidhaa yako.' : 'The first product videos will appear here. Be the first to share your product.')}</p>
            {activeTab === 'for-you' && (
              <button className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-sm font-bold text-white" onClick={() => void openUpload()} type="button"><Plus className="size-4" />{isSwahili ? 'Tuma video ya kwanza' : 'Post the first video'}</button>
            )}
          </div>
        ) : (
          <div className="relative">
          <div
            className="shorts-feed-scroll relative z-10 min-h-0 w-full overflow-hidden overscroll-contain bg-slate-950 transition-[height,width,margin] duration-300 ease-out lg:rounded-[24px] lg:shadow-[0_24px_90px_rgba(0,0,0,0.45)] lg:ring-1 lg:ring-white/10"
            onPointerDown={handleFeedPointerDown}
            onPointerMove={handleFeedPointerMove}
            onPointerUp={handleFeedPointerUp}
            onPointerCancel={handleFeedPointerCancel}
            onWheel={handleFeedWheel}
            ref={feedRef}
            style={{ width: commentOpen && !isDesktop ? 'min(100%, 25.3125dvh)' : 'min(100%, 56.25dvh)', height: `${activeVideoHeight}dvh`, marginTop: commentOpen && !isDesktop ? '0' : undefined, touchAction: 'pan-x' }}
          >
            <div
              className="shorts-feed-track"
              style={{
                transform: `translate3d(0, calc(${-activeIndex * activeVideoHeight}dvh + ${dragOffset}px), 0)`,
                transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
            {visibleReels.map((reel, index) => {
              const stats = engagement[reel.id] ?? EMPTY_ENGAGEMENT;
              const isPaused = pausedIds.has(reel.id);
              const isFollowingBusy = interactionBusy === `${reel.id}:follow`;
              const timing = playbackTimes[reel.id] ?? { currentTime: 0, duration: 0 };
              const progress = timing.duration > 0 ? Math.min(100, (timing.currentTime / timing.duration) * 100) : 0;
              const slideHeight = commentOpen && !isDesktop ? '45dvh' : '100dvh';
              return (
                <article
                  className="shorts-feed-slide relative isolate min-h-0 w-full overflow-hidden bg-slate-950 text-white transition-[height] duration-300 ease-out"
                  data-reel-id={reel.id}
                  data-clean-mode={cleanMode ? 'true' : 'false'}
                  style={{ height: slideHeight, minHeight: slideHeight }}
                  key={reel.id}
                >
                  <video
                    className="absolute inset-0 size-full cursor-pointer object-cover"
                    loop={!autoScroll}
                    muted={muted}
                    playsInline
                    preload={index === activeIndex ? 'auto' : dataSaver ? (index === activeIndex + 1 ? 'metadata' : 'none') : (index > activeIndex && index <= activeIndex + 2 ? 'auto' : 'none')}
                    data-reel-video
                    onLoadStart={() => { if (reel.id === activeId) setBufferingIds((current) => new Set(current).add(reel.id)); }}
                    onLoadedMetadata={(event) => {
                      // React may defer functional state updaters until after the
                      // SyntheticEvent has been released. Capture primitives now;
                      // event.currentTarget becomes null after this handler returns.
                      const video = event.currentTarget;
                      const currentTime = video.currentTime;
                      const duration = Number.isFinite(video.duration) ? video.duration : 0;
                      setPlaybackTimes((current) => ({
                        ...current,
                        [reel.id]: { currentTime, duration },
                      }));
                    }}
                    onLoadedData={(event) => {
                      setFailedVideoIds((current) => {
                        if (!current.has(reel.id)) return current;
                        const next = new Set(current);
                        next.delete(reel.id);
                        return next;
                      });
                      setBufferingIds((current) => { const next = new Set(current); next.delete(reel.id); return next; });
                      tryPlayReel(reel.id, event.currentTarget);
                    }}
                    onCanPlay={(event) => {
                      setBufferingIds((current) => { const next = new Set(current); next.delete(reel.id); return next; });
                      tryPlayReel(reel.id, event.currentTarget);
                    }}
                    onWaiting={() => { if (reel.id === activeId) setBufferingIds((current) => new Set(current).add(reel.id)); }}
                    onPlaying={() => setBufferingIds((current) => { const next = new Set(current); next.delete(reel.id); return next; })}
                    onError={() => { setBufferingIds((current) => { const next = new Set(current); next.delete(reel.id); return next; }); setFailedVideoIds((current) => new Set(current).add(reel.id)); }}
                    onClick={(event) => {
                      if (Date.now() < suppressVideoClickUntilRef.current) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                      }
                      togglePause(reel.id);
                    }}
                    onPlay={(event) => {
                      const video = event.currentTarget;
                      // Browsers may resolve an old play() request after a swipe.
                      // Never allow a reel that is no longer active to keep playing.
                      if (activeIdRef.current !== reel.id || pausedIdsRef.current.has(reel.id)) {
                        video.pause();
                        return;
                      }
                      if (!watchRef.current.has(reel.id)) {
                        watchRef.current.set(reel.id, {
                          sessionId: crypto.randomUUID(),
                          lastTime: video.currentTime,
                          watchDurationMs: 0,
                        });
                      }
                      registerView(reel.id);
                    }}
                    onTimeUpdate={(event) => {
                      const video = event.currentTarget;
                      trackWatchProgress(reel.id, video);
                      setPlaybackTimes((current) => ({ ...current, [reel.id]: { currentTime: video.currentTime, duration: Number.isFinite(video.duration) ? video.duration : 0 } }));
                      // Reels loop continuously, so detect the end before the browser resets currentTime.
                      if (Number.isFinite(video.duration) && video.duration > 0 && video.currentTime >= video.duration - 0.25) {
                        flushWatch(reel.id, true);
                      }
                    }}
                    onPause={(event) => flushWatch(reel.id, event.currentTarget.ended)}
                    onEnded={() => {
                      flushWatch(reel.id, true);
                      if (autoScroll && reel.id === activeId) moveToReel(activeIndex + 1);
                    }}
                    ref={(node) => {
                      if (node) videoRefs.current.set(reel.id, node);
                      else videoRefs.current.delete(reel.id);
                    }}
                    src={reel.videoUrl}
                  />

                  <div className="shorts-clean-hide pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,.62)_0%,rgba(2,6,23,.08)_23%,rgba(2,6,23,.02)_48%,rgba(2,6,23,.86)_100%)]" />
                  <div className="shorts-clean-hide pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/25 via-transparent to-slate-950/25" />

                  {bufferingIds.has(reel.id) && reel.id === activeId && !failedVideoIds.has(reel.id) && (
                    <div aria-label={isSwahili ? 'Video inapakia' : 'Video buffering'} className="shorts-clean-hide pointer-events-none absolute inset-0 z-20 overflow-hidden bg-black/10" role="status">
                      <div className="shorts-buffer-shimmer absolute inset-0" />
                      <div className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[10px] font-bold text-white/80 backdrop-blur">{isSwahili ? 'Inapakia video…' : 'Buffering video…'}</div>
                    </div>
                  )}

                  {failedVideoIds.has(reel.id) && (
                    <div className="shorts-clean-hide absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/70 px-8 text-center">
                      <p className="text-sm font-bold text-white">
                        {isSwahili ? 'Video imeshindwa kuanza kucheza.' : 'This video could not start playing.'}
                      </p>
                      <button
                        className="rounded-full bg-white px-5 py-2.5 text-xs font-black text-slate-950"
                        onClick={() => retryVideo(reel.id)}
                        type="button"
                      >
                        {isSwahili ? 'Jaribu tena' : 'Try again'}
                      </button>
                    </div>
                  )}

                  <div className="absolute right-3 top-[92px] z-30 flex items-center gap-1.5 lg:right-4 lg:top-4">
                    <button
                      aria-label={cleanMode ? (isSwahili ? 'Onyesha vidhibiti' : 'Show overlays') : (isSwahili ? 'Washa hali safi' : 'Enable Clean Mode')}
                      aria-pressed={cleanMode}
                      className="rounded-full border border-white/20 bg-black/40 px-2.5 py-2 text-[9px] font-black text-white shadow-lg backdrop-blur-xl transition hover:scale-105 active:scale-95"
                      onClick={(event) => { event.stopPropagation(); toggleCleanMode(); }}
                      type="button"
                    >{cleanMode ? 'UI' : 'CLEAN'}</button>
                    {!cleanMode && (
                      <>
                        <button aria-label={autoScroll ? 'Disable Auto-Scroll' : 'Enable Auto-Scroll'} aria-pressed={autoScroll} className={`rounded-full border border-white/20 px-2.5 py-2 text-[9px] font-black shadow-lg backdrop-blur-xl transition hover:scale-105 active:scale-95 ${autoScroll ? 'bg-[#f7d94c] text-slate-950' : 'bg-black/40 text-white'}`} onClick={(event) => { event.stopPropagation(); setAutoScroll((value) => !value); }} type="button">AUTO</button>
                        <button aria-label={dataSaver ? 'Disable Data Saver' : 'Enable Data Saver'} aria-pressed={dataSaver} title={isSwahili ? 'Hupunguza video zinazopakiwa mapema; haibadilishi resolution ya MP4 iliyopo.' : 'Reduces preloading; does not change the resolution of the uploaded MP4.'} className={`rounded-full border border-white/20 px-2.5 py-2 text-[9px] font-black shadow-lg backdrop-blur-xl transition hover:scale-105 active:scale-95 ${dataSaver ? 'bg-emerald-400 text-slate-950' : 'bg-black/40 text-white'}`} onClick={(event) => { event.stopPropagation(); setDataSaver((value) => !value); }} type="button">DATA</button>
                        <button
                          aria-label={muted ? (isSwahili ? 'Washa sauti' : 'Unmute') : (isSwahili ? 'Zima sauti' : 'Mute')}
                          className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white shadow-lg backdrop-blur-xl transition hover:scale-105 active:scale-95 hover:bg-black/55"
                          onClick={(event) => { event.stopPropagation(); toggleMute(reel.id); }}
                          type="button"
                        >
                          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                        </button>
                      </>
                    )}
                  </div>

                  {isPaused && (
                    <button
                      aria-label={isSwahili ? 'Endelea kucheza' : 'Resume video'}
                      className="shorts-clean-hide absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-xl"
                      onClick={() => togglePause(reel.id)}
                      type="button"
                    >
                      <span className="ml-1 text-2xl">▶</span>
                    </button>
                  )}

                  <div className={`shorts-clean-hide absolute bottom-3 right-2.5 z-20 flex w-[64px] flex-col items-center gap-2.5 sm:right-4 ${commentOpen && !isDesktop ? 'hidden' : ''}`}>
                    <div className="relative">
                      <Link
                        aria-label={formatCreatorName(reel.sellerUsername)}
                        className="flex size-11 items-center justify-center overflow-hidden rounded-full border-2 border-white/90 bg-gradient-to-br from-brand-600 to-brand-950 text-white shadow-[0_8px_28px_rgba(0,0,0,.35)]"
                        href={`/seller/${encodeURIComponent(reel.sellerUsername)}`}
                      >
                        {reel.sellerProfileImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img alt="" className="size-full object-cover" src={reel.sellerProfileImageUrl} />
                        ) : <UserRound className="size-5" />}
                      </Link>
                      <button
                        aria-label={stats.following ? (isSwahili ? 'Acha kufollow' : 'Unfollow seller') : (isSwahili ? 'Follow muuzaji' : 'Follow seller')}
                        className={`absolute -bottom-1.5 left-1/2 flex size-[22px] -translate-x-1/2 items-center justify-center rounded-full border-2 border-slate-950 shadow-lg transition hover:scale-110 ${stats.following ? 'bg-white text-slate-950' : 'bg-[#f7d94c] text-slate-950'}`}
                        disabled={isFollowingBusy}
                        onClick={() => void sendInteraction('follow', reel)}
                        type="button"
                      >
                        {stats.following ? <Check className="size-3" strokeWidth={3} /> : <Plus className="size-3" strokeWidth={3} />}
                      </button>
                    </div>

                    <button aria-label={stats.liked ? (isSwahili ? 'Ondoa like' : 'Unlike video') : (isSwahili ? 'Penda video' : 'Like video')} aria-pressed={stats.liked} className="group flex flex-col items-center gap-1 text-white" onClick={() => void sendInteraction('like', reel)} type="button">
                      <span className={`flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110 ${stats.liked ? 'text-rose-400' : 'text-white'}`}>
                        <Heart className={`size-6 ${stats.liked ? 'fill-rose-400' : ''}`} />
                      </span>
                      <span className="text-[10px] font-black drop-shadow">{compactCount(stats.likeCount)}</span>
                    </button>

                    <button aria-label={isSwahili ? 'Fungua maoni' : 'Open comments'} aria-expanded={commentOpen && activeId === reel.id} className="group flex flex-col items-center gap-1 text-white" onClick={() => { setActiveId(reel.id); if (window.matchMedia('(max-width: 1023px)').matches) setCommentOpen(true); else setDesktopCommentsOpen(true); }} type="button">
                      <span className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110">
                        <MessageCircle className="size-5" />
                      </span>
                      <span className="text-[10px] font-black drop-shadow">{compactCount(stats.commentCount)}</span>
                    </button>

                    <button aria-label={stats.favorited ? (isSwahili ? 'Ondoa hifadhi' : 'Remove bookmark') : (isSwahili ? 'Hifadhi video' : 'Bookmark video')} aria-pressed={stats.favorited} className="group flex flex-col items-center gap-1 text-white" onClick={() => void sendInteraction('favorite', reel)} type="button">
                      <span className={`flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110 ${stats.favorited ? 'text-lime-300' : 'text-white'}`}>
                        <Bookmark className={`size-5 ${stats.favorited ? 'fill-lime-300' : ''}`} />
                      </span>
                      <span className="text-[9px] font-bold drop-shadow">{isSwahili ? 'Hifadhi' : 'Save'}</span>
                    </button>

                    <button aria-label={isSwahili ? 'Shiriki video' : 'Share video'} className="group flex flex-col items-center gap-1 text-white" onClick={() => void shareReel(reel)} type="button">
                      <span className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition group-hover:scale-110">
                        <Share2 className="size-5" />
                      </span>
                      <span className="text-[9px] font-bold drop-shadow">{isSwahili ? 'Shiriki' : 'Share'}</span>
                    </button>

                    <div className="relative">
                      <button
                        aria-expanded={stackMenuId === reel.id}
                        aria-label={isSwahili ? 'Chaguo zaidi' : 'More options'}
                        className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/30 shadow-lg backdrop-blur-xl transition hover:scale-110"
                        onClick={(event) => { event.stopPropagation(); setStackMenuId((current) => (current === reel.id ? null : reel.id)); }}
                        type="button"
                      >
                        <MoreVertical className="size-5" />
                      </button>
                      {stackMenuId === reel.id && (
                        <div className="absolute bottom-12 right-0 z-30 w-44 overflow-hidden rounded-xl border border-white/15 bg-[#141418]/95 py-1 text-left shadow-2xl backdrop-blur-xl" data-stack-menu="true">
                          <button
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[11px] font-bold text-white/80 transition hover:bg-white/10 hover:text-white"
                            onClick={() => { setStackMenuId(null); void markNotInterested(reel); }}
                            type="button"
                          >
                            <EyeOff className="size-4" /> {isSwahili ? 'Sionyeshe video kama hii' : 'Not interested'}
                          </button>
                          <button
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[11px] font-bold text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                            disabled={downloadBusy}
                            onClick={() => { setStackMenuId(null); void downloadReel(reel); }}
                            type="button"
                          >
                            {downloadBusy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowDownToLine className="size-4" />} {isSwahili ? 'Pakua video' : 'Download video'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Soft bottom vignette keeps the white creator/caption text readable. */}
                  <div
                    className="shorts-clean-hide pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[46%]"
                    style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)' }}
                  />
                  <div className="shorts-clean-hide absolute bottom-0 left-0 right-[76px] z-10 space-y-1.5 p-3 pb-7 sm:p-4 sm:pb-8">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Link className="min-w-0 truncate text-sm font-black text-white drop-shadow-lg hover:underline" href={`/seller/${encodeURIComponent(reel.sellerUsername)}`}>{formatCreatorName(reel.sellerUsername)}</Link>
                      <span className="inline-flex max-w-[60%] shrink-0 items-center gap-1 rounded-full border border-white/20 bg-black/40 px-2 py-0.5 text-[9px] font-bold text-white/85 backdrop-blur">
                        <span aria-hidden="true">📍</span>
                        <span className="max-w-[140px] truncate">{reel.universityName?.trim() || campusFallbackLabel}</span>
                      </span>
                      <span className="shrink-0 text-[9px] text-white/65">· {relativeTime(reel.createdAt, isSwahili)}</span>
                    </div>
                    <h2 className="line-clamp-1 text-base font-black leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,.65)]">{productDisplayName(reel.listingTitle, productFallbackLabel)}</h2>
                    {reel.caption && <p className="line-clamp-2 text-[11px] font-medium leading-4 text-white/85 drop-shadow">{reel.caption}</p>}
                    <div className="flex items-center gap-2 pt-1 text-[9px] font-semibold text-white/70">
                      <span className={`shorts-audio-eq ${isPaused ? 'is-paused' : ''}`} aria-hidden="true"><i /><i /><i /><i /></span>
                      <span className="max-w-[160px] truncate">{isSwahili ? 'Sauti ya video' : 'Original video sound'} · {formatCreatorName(reel.sellerUsername)}</span>
                      <span className={`shorts-vinyl ${isPaused ? 'is-paused' : ''}`} aria-hidden="true"><i /></span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <Link
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-black text-white shadow-lg ring-1 ring-white/15 backdrop-blur-xl transition hover:bg-black/65"
                        href={`/listing/${reel.listingId}`}
                      >
                        <span aria-hidden="true">🛍</span>
                        <span className="min-w-0 truncate">{productDisplayName(reel.listingTitle, productFallbackLabel)}</span>
                        <span aria-hidden="true" className="shrink-0 text-white/50">•</span>
                        <span className="shrink-0 text-[#f7d94c]">{formatPrice(reel.priceTsh)}</span>
                        <span className="shrink-0 text-[#f7d94c]">→ {isSwahili ? 'Angalia' : 'View'}</span>
                      </Link>
                      <span className="text-[9px] font-semibold text-white/70">{compactCount(stats.viewCount)} views</span>
                    </div>
                  </div>

                  {heartBursts.filter((burst) => burst.reelId === reel.id).map((burst) => (
                    <span aria-hidden="true" className="shorts-clean-hide shorts-heart-burst" key={burst.id} onAnimationEnd={() => setHeartBursts((current) => current.filter((item) => item.id !== burst.id))} style={{ left: `${burst.x}%`, top: `${burst.y}%` }}>
                      <Heart className="size-20 fill-rose-500 text-rose-500 drop-shadow-[0_8px_24px_rgba(244,63,94,.55)]" strokeWidth={1.5} />
                    </span>
                  ))}

                  {holding2x && reel.id === activeId && <div className="shorts-clean-hide shorts-speed-pill">2x Speed <span aria-hidden="true">»</span></div>}

                  <div className="shorts-clean-hide shorts-scrubber" onPointerDown={(event) => event.stopPropagation()} onPointerMove={(event) => {
                    const bounds = event.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
                    const duration = videoRefs.current.get(reel.id)?.duration || timing.duration;
                    setScrubInfo({ reelId: reel.id, time: ratio * duration, ratio: ratio * 100 });
                  }} onPointerLeave={() => setScrubInfo(null)}>
                    {scrubInfo?.reelId === reel.id && (
                      <span className="shorts-scrub-time" style={{ left: `${scrubInfo.ratio}%` }}>{formatVideoTime(scrubInfo.time)} / {formatVideoTime(timing.duration)}</span>
                    )}
                    <input aria-label={isSwahili ? 'Tafuta muda wa video' : 'Seek video'} aria-valuetext={`${formatVideoTime(timing.currentTime)} / ${formatVideoTime(timing.duration)}`} className="shorts-scrubber-input" max={Math.max(1, timing.duration)} min={0} onChange={(event) => {
                      const nextTime = Number(event.target.value);
                      const video = videoRefs.current.get(reel.id);
                      if (video) video.currentTime = nextTime;
                      setPlaybackTimes((current) => ({ ...current, [reel.id]: { currentTime: nextTime, duration: timing.duration } }));
                      setScrubInfo({ reelId: reel.id, time: nextTime, ratio: timing.duration > 0 ? (nextTime / timing.duration) * 100 : 0 });
                    }} onPointerUp={() => setScrubInfo(null)} step="0.1" type="range" value={Math.min(timing.currentTime, timing.duration || 0)} />
                    <span className="shorts-scrubber-track"><i style={{ width: `${progress}%` }} /></span>
                  </div>
                </article>
              );
            })}
            </div>
          </div>
            {isDesktop && visibleReels.length > 1 && (
              <div aria-label={isSwahili ? 'Urambazaji wa video' : 'Reel navigation'} className="absolute left-[calc(100%+14px)] top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 lg:flex" role="group">
                <button
                  aria-label={isSwahili ? 'Video iliyotangulia' : 'Previous reel'}
                  className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white shadow-xl backdrop-blur-xl transition hover:scale-105 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                  disabled={activeIndex <= 0}
                  onClick={() => moveToReel(activeIndex - 1)}
                  type="button"
                >
                  <ChevronUp className="size-5" />
                </button>
                <button
                  aria-label={isSwahili ? 'Video inayofuata' : 'Next reel'}
                  className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white shadow-xl backdrop-blur-xl transition hover:scale-105 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                  disabled={activeIndex >= visibleReels.length - 1}
                  onClick={() => moveToReel(activeIndex + 1)}
                  type="button"
                >
                  <ChevronDown className="size-5" />
                </button>
              </div>
            )}
          </div>
        )}

        {shareMessage && <div className="mt-3 rounded-xl border border-divider bg-surface px-4 py-2.5 text-center text-xs font-bold text-ink shadow-sm">{shareMessage}</div>}
      </section>

      <aside className={`hidden h-full min-h-0 flex-col border-l border-white/10 bg-[#0d0e13] px-5 py-7 ${desktopCommentsOpen ? "lg:flex" : "lg:hidden"}`}>
        <div className="flex items-center justify-between border-b border-white/10 pb-5">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#f7d94c]">SHORTS COMMUNITY</p>
            <h2 className="mt-1 text-lg font-black text-white">{isSwahili ? 'Maoni ya video' : 'Video comments'}</h2>
          </div>
          <div className="flex items-center gap-2"><span className="rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white/70">{compactCount(activeStats.commentCount)}</span><button aria-label={isSwahili ? "Funga maoni" : "Close comments panel"} className="flex size-8 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white" onClick={() => setDesktopCommentsOpen(false)} type="button"><X className="size-4" /></button></div>
        </div>
        {activeReel ? (
          <>
            <div className="mt-5 rounded-xl border border-white/10 bg-[#18181D] p-4">
              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-white/45">{isSwahili ? 'Bidhaa kwenye video' : 'Featured product'}</p>
              <div className="mt-3 flex items-start gap-3">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-white/[0.06]">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ShoppingBag className="size-6 text-white/25" />
                  </div>
                  {/* Thumbnail: first frame of the reel video. Falls back to the icon tile while metadata loads or on failure. */}
                  <video aria-hidden="true" className="absolute inset-0 size-full object-cover" muted playsInline preload="metadata" src={`${activeReel.videoUrl}#t=0.5`} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-sm font-black leading-5 text-white">{productDisplayName(activeReel.listingTitle, productFallbackLabel)}</h3>
                  <p className="mt-1.5 text-lg font-black tracking-tight text-[#f7d94c]">{formatPrice(activeReel.priceTsh)}</p>
                  {activeReel.universityName && (
                    <span className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[9px] font-bold text-white/70">
                      <span aria-hidden="true">📍</span>
                      <span className="min-w-0 truncate">{activeReel.universityName}</span>
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Link className="min-w-0 truncate text-[11px] font-bold text-white/70 hover:text-white" href={`/seller/${encodeURIComponent(activeReel.sellerUsername)}`}>{formatCreatorName(activeReel.sellerUsername)}</Link>
                <Link className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#f7d94c] px-3 py-2 text-[10px] font-black text-slate-950 transition hover:bg-[#ffe879]" href={`/listing/${activeReel.listingId}`}><ShoppingBag className="size-3.5" />{isSwahili ? 'Angalia bidhaa' : 'View product'}</Link>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between">
              <h3 className="text-xs font-black text-white">{isSwahili ? 'Mazungumzo' : 'Discussion'}</h3>
              <div className="flex items-center gap-3">
                <button className={`text-[10px] font-bold ${commentSort === 'popular' ? 'text-[#f7d94c]' : 'text-white/45'}`} onClick={() => setCommentSort('popular')} type="button">{isSwahili ? 'Maarufu' : 'Top'}</button>
                <button className={`text-[10px] font-bold ${commentSort === 'newest' ? 'text-[#f7d94c]' : 'text-white/45'}`} onClick={() => setCommentSort('newest')} type="button">{isSwahili ? 'Mpya' : 'Newest'}</button>
              </div>
            </div>
            <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              {commentTree.length ? commentTree.map((comment) => renderComment(comment, 'dark')) : (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                  <MessageCircle className="size-8 text-white/25" />
                  <p className="mt-3 text-xs font-bold text-white">{isSwahili ? 'Anza mazungumzo' : 'Start the conversation'}</p>
                  <p className="mt-1 max-w-[220px] text-[10px] leading-5 text-white/45">{isSwahili ? 'Kuwa wa kwanza kutoa maoni kwenye video hii.' : 'Be the first to comment on this video.'}</p>
                </div>
              )}
            </div>
            <form className="mt-4 border-t border-white/10 pt-3" onSubmit={postComment}>
              {replyingTo && (
                <div className="mb-2 flex items-center justify-between rounded-lg bg-white/[0.06] px-3 py-2 text-[10px] text-white/70">
                  <span>{isSwahili ? 'Unamjibu' : 'Replying to'} <strong className="text-white">@{replyingTo.username}</strong></span>
                  <button aria-label={isSwahili ? 'Futa jibu' : 'Cancel reply'} className="text-white/60" onClick={() => setReplyingTo(null)} type="button"><X className="size-3.5" /></button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input className="h-10 min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.06] px-4 text-xs text-white outline-none placeholder:text-white/35 focus:border-[#f7d94c]" maxLength={500} onChange={(event) => setCommentDraft(event.target.value)} placeholder={replyingTo ? (isSwahili ? 'Andika jibu…' : 'Write a reply…') : (isSwahili ? 'Andika maoni…' : 'Add a comment…')} value={commentDraft} />
                <button className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f7d94c] text-slate-950 transition hover:bg-[#ffe879] disabled:opacity-40" disabled={!commentDraft.trim() || postingComment} type="submit">{postingComment ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}</button>
              </div>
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
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/20 p-0 sm:items-center sm:p-4 lg:hidden" onClick={() => setCommentOpen(false)}>
          <section
            aria-label={isSwahili ? 'Maoni ya Shorts' : 'Shorts comments'}
            aria-modal="true"
            className="flex h-[55dvh] max-h-[55dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] border border-divider bg-white shadow-2xl sm:rounded-[28px]"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="flex items-center justify-between border-b border-divider px-4 py-3">
              <div>
                <h2 className="text-sm font-black text-ink">{isSwahili ? 'Maoni' : 'Comments'} · {compactCount(activeStats.commentCount)}</h2>
                <p className="mt-0.5 text-[10px] text-ink-muted">{isSwahili ? 'Shiriki maoni yako kuhusu video.' : 'Join the conversation.'}</p>
              </div>
              <button aria-label={isSwahili ? 'Funga' : 'Close'} className="flex size-8 items-center justify-center rounded-full bg-canvas text-ink-muted" onClick={() => setCommentOpen(false)} type="button"><X className="size-4" /></button>
            </div>
            <div className="flex items-center gap-4 border-b border-divider px-4 py-2">
              <button className={`text-[11px] font-bold ${commentSort === 'popular' ? 'text-ink' : 'text-ink-muted'}`} onClick={() => setCommentSort('popular')} type="button">{isSwahili ? 'Maarufu' : 'Top comments'}</button>
              <button className={`text-[11px] font-bold ${commentSort === 'newest' ? 'text-ink' : 'text-ink-muted'}`} onClick={() => setCommentSort('newest')} type="button">{isSwahili ? 'Mpya' : 'Newest'}</button>
            </div>
            <div className="min-h-[160px] flex-1 space-y-4 overflow-y-auto px-4 py-3">
              {commentTree.length ? commentTree.map((comment) => renderComment(comment, 'light')) : (
                <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-center">
                  <MessageCircle className="size-8 text-slate-300" />
                  <p className="mt-3 text-xs font-bold text-ink">{isSwahili ? 'Anza mazungumzo' : 'Start the conversation'}</p>
                  <p className="mt-1 text-[10px] text-ink-muted">{isSwahili ? 'Kuwa wa kwanza kutoa maoni kwenye video hii.' : 'Be the first to comment on this video.'}</p>
                </div>
              )}
            </div>
            <form className="border-t border-divider bg-white p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]" onSubmit={postComment}>
              {replyingTo && (
                <div className="mb-2 flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-[10px] text-ink-muted">
                  <span>{isSwahili ? 'Unamjibu' : 'Replying to'} <strong className="text-ink">@{replyingTo.username}</strong></span>
                  <button aria-label={isSwahili ? 'Futa jibu' : 'Cancel reply'} className="text-ink-muted" onClick={() => setReplyingTo(null)} type="button"><X className="size-3.5" /></button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                 
                  className="h-10 min-w-0 flex-1 rounded-full border border-divider bg-canvas px-4 text-xs text-ink outline-none transition focus:border-brand-600 focus:bg-white"
                  maxLength={500}
                  onChange={(event) => setCommentDraft(event.target.value)}
                  placeholder={replyingTo ? (isSwahili ? 'Andika jibu…' : 'Write a reply…') : (isSwahili ? 'Ongeza maoni…' : 'Add a comment…')}
                  value={commentDraft}
                />
                <button className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white shadow-md transition hover:bg-brand-800 disabled:opacity-40" disabled={!commentDraft.trim() || postingComment} type="submit">
                  {postingComment ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
                </button>
              </div>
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
