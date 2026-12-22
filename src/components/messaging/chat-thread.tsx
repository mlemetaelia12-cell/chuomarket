'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ChatPriceNegotiation } from '@/components/messaging/chat-price-negotiation';
import { AppearanceControl } from '@/components/appearance/appearance-control';
import styles from './messages-workspace.module.css';
import { TransactionPanel } from '@/components/transactions/transaction-panel';
import { SellerReviewForm } from '@/components/sellers/seller-review-form';
import { VoiceNotePlayer } from '@/components/messaging/voice-note-player';
import { ArrowLeft, AudioLines, Ban, Flag, Forward, House, ImagePlus, LoaderCircle, MoreHorizontal, Package, Reply, Search, Send, Smile, Trash2, X } from 'lucide-react';

type ChatMessage = {
  id: string;
  senderId: string;
  senderUsername: string;
  senderProfileImageUrl?: string | null;
  kind: string;
  body: string | null;
  imageUrl: string | null;
  sharedListingId: string | null;
  sharedListingTitle: string | null;
  sharedListingPriceTsh: number | null;
  replyToMessageId?: string | null;
  replyToBody?: string | null;
  audioUrl?: string | null;
  audioMimeType?: string | null;
  audioDurationMs?: number | null;
  deliveredAt?: string | null;
  createdAt: string;
  readAt: string | null;
  deleted?: boolean;
  reactions?: { userId: string; emoji: string }[];
};
type Conversation = {
  id: string;
  listingId: string | null;
  wantedProductId: string | null;
  isWanted: boolean;
  listingTitle: string;
  listingDescription: string;
  listingPriceTsh: number;
  listingStatus: string;
  listingReserved: boolean;
  listingMeetingPlace: string;
  listingImage: string | null;
  buyerId: string;
  sellerId: string;
  buyerUsername: string;
  sellerUsername: string;
  buyerProfileImageUrl: string | null;
  sellerProfileImageUrl: string | null;
  sellerUniversity: string | null;
  isBuyer: boolean;
  hasReviewed: boolean;
  counterpartUsername: string;
  counterpartLastSeenAt?: string | null;
  counterpartOnline?: boolean;
  counterpartTyping?: boolean;
  blockedByMe?: boolean;
  blockedMe?: boolean;
  threadId: string;
  contextConversationId: string;
  contexts: Array<{
    conversationId: string;
    listingId: string | null;
    wantedProductId: string | null;
    isWanted: boolean;
    title: string;
    priceTsh: number;
    status: string;
    isReserved: boolean;
    imageUrl: string | null;
  }>;
};
type Product = { id: string; title: string; priceTsh: number; imageUrl: string | null };


function HandshakeIcon() {
  return <span aria-hidden="true" className="text-[13px] leading-none">🤝</span>;
}

function formatDisplayName(username: string): string {
  const raw = (username || '').trim();
  if (!raw) return 'User';
  let base = raw.replace(/[_\-.]+/g, ' ').trim();
  const segments = base.split(' ').filter(Boolean);
  const last = segments[segments.length - 1] ?? '';
  // Auto-generated handles carry a long hex / numeric id suffix (e.g. buildwebtz_45a3f2c1).
  if (segments.length > 1 && last.length >= 6 && /^[0-9a-f]+$/i.test(last)) segments.pop();
  base = segments.join(' ');
  base = base.replace(/\s*[0-9a-f]{6,}$/i, '').replace(/\s*\d{3,}$/, '').trim();
  if (!base) base = raw.replace(/[_\-.]+/g, ' ').trim() || raw;
  const readable = base.replace(/\b\w/g, (character) => character.toUpperCase());
  return readable.slice(0, 28) || raw;
}

function messageDayKey(value: string): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function messageDayLabel(value: string, locale: string): string {
  const date = new Date(value);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
  if (messageDayKey(value) === todayKey) return locale === 'sw' ? 'Leo' : 'Today';
  if (messageDayKey(value) === yesterdayKey) return locale === 'sw' ? 'Jana' : 'Yesterday';
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

async function compressChatImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('unsupported');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1200 / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('processing_failed');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
      if (blob && blob.size <= 400 * 1024) return blob;
    }
    throw new Error('image_too_large');
  } finally {
    bitmap.close();
  }
}

export function ChatThread({ conversationId, embedded = false }: { conversationId: string; embedded?: boolean }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [contextConversationId, setContextConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');
  const [draft, setDraft] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [reactionTarget, setReactionTarget] = useState<string | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [forwardThreads, setForwardThreads] = useState<{ id: string; counterpartUsername: string }[]>([]);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [voicePreviewUrl, setVoicePreviewUrl] = useState<string | null>(null);
  const [voicePreviewBlob, setVoicePreviewBlob] = useState<Blob | null>(null);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [microphoneGranted, setMicrophoneGranted] = useState(false);
  const [microphoneRequesting, setMicrophoneRequesting] = useState(false);
  const [voiceLocked, setVoiceLocked] = useState(false);
  const [voiceUploading, setVoiceUploading] = useState(false);
  const [voiceDurationMs, setVoiceDurationMs] = useState(0);
  const [uploadedVoice, setUploadedVoice] = useState<{ objectKey: string; mimeType: string; sizeBytes: number; durationMs: number; contextConversationId: string } | null>(null);
  const [dataSaver, setDataSaver] = useState(false);
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(() => new Set());
  const voicePreviewUrlRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const voiceStartedAtRef = useRef(0);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceStopActionRef = useRef<'preview' | 'send' | 'cancel'>('preview');
  const voiceModeRef = useRef<'preview' | 'hold'>('preview');
  const holdPointerRef = useRef<number | null>(null);
  const holdOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reservationBusy, setReservationBusy] = useState(false);
  const chatShellRef = useRef<HTMLElement>(null);
  const messagesPanelRef = useRef<HTMLElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const initialScrollDone = useRef(false);
  const wasAtBottom = useRef(true);
  const initialLoaded = useRef(false);
  const requestInFlight = useRef(false);
  const api = `/api/messages/conversations/${conversationId}`;
  const activeContextId = contextConversationId ?? conversation?.contextConversationId ?? conversation?.id ?? null;

  const load = useCallback(async (quiet = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (!quiet && !initialLoaded.current) setBusy(true);
    try {
      const url = contextConversationId ? `${api}?contextId=${encodeURIComponent(contextConversationId)}` : api;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      const data = await response.json() as { conversation: Conversation; messages: ChatMessage[]; currentUserId: string };
      setConversation(data.conversation);
      setBlockedByMe(Boolean(data.conversation.blockedByMe));
      setContextConversationId((current) => current ?? data.conversation.contextConversationId ?? data.conversation.id);
      setMessages(data.messages);
      setCurrentUserId(data.currentUserId);
      if (document.visibilityState === 'visible') {
        void fetch(`${api}/read`, { method: 'POST' }).catch(() => undefined);
      }
      setError('');
      initialLoaded.current = true;
    } catch {
      setError(sw ? 'Imeshindikana kufungua mazungumzo haya.' : 'Could not open this conversation.');
    } finally {
      requestInFlight.current = false;
      if (!quiet) setBusy(false);
    }
  }, [api, contextConversationId, sw]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 5000);
    const refreshWhenActive = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    document.addEventListener('visibilitychange', refreshWhenActive);
    window.addEventListener('focus', refreshWhenActive);
    window.addEventListener('online', refreshWhenActive);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenActive);
      window.removeEventListener('focus', refreshWhenActive);
      window.removeEventListener('online', refreshWhenActive);
    };
  }, [load]);

  const activeConversationId = conversation?.id;
  const hasDraft = Boolean(draft.trim());

  useEffect(() => {
    if (!activeConversationId) return;
    const pingTyping = (typing: boolean) => fetch(api + '/presence', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ typing }),
    }).catch(() => undefined);
    void pingTyping(hasDraft);
    const timer = hasDraft ? window.setInterval(() => void pingTyping(true), 4000) : null;
    return () => {
      if (timer !== null) window.clearInterval(timer);
      void pingTyping(false);
    };
  }, [api, activeConversationId, hasDraft]);

  useEffect(() => {
    if (!activeConversationId) return;
    const ping = () => fetch(api + '/presence', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}),
    }).catch(() => undefined);
    void ping();
    const timer = window.setInterval(ping, 20000);
    return () => { window.clearInterval(timer); void fetch(api + '/presence', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ typing: false }),
    }).catch(() => undefined); };
  }, [api, activeConversationId]);

  useEffect(() => {
    if (!pendingPhoto?.url) return;
    return () => URL.revokeObjectURL(pendingPhoto.url);
  }, [pendingPhoto?.url]);

  async function runMessageAction(payload: Record<string, string>) {
    const response = await fetch(api + '/actions', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) {
      setError(result.error === 'delete_window_expired'
        ? (sw ? 'Muda wa kufuta kwa wote umeisha.' : 'The delete-for-everyone time window has expired.')
        : (sw ? 'Hatua haikukamilika. Jaribu tena.' : 'The action could not be completed.'));
      return false;
    }
    await load(true);
    return true;
  }

  async function openForward(message: ChatMessage) {
    const response = await fetch('/api/messages/conversations', { cache: 'no-store' });
    const result = await response.json().catch(() => ({})) as { conversations?: { id: string; counterpartUsername: string }[] };
    if (!response.ok) { setError(sw ? 'Imeshindikana kupakia chats.' : 'Could not load chats.'); return; }
    setForwardThreads((result.conversations ?? []).filter((item) => item.id !== conversation?.threadId));
    setForwardingMessage(message);
  }

  async function sendForward(targetThreadId: string) {
    if (!forwardingMessage) return;
    if (await runMessageAction({ action: 'forward', messageId: forwardingMessage.id, targetThreadId })) setForwardingMessage(null);
  }

  async function setUserBlock(block: boolean) {
    const response = await fetch(api + '/safety', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: block ? 'block' : 'unblock' }),
    });
    if (response.ok) { setBlockedByMe(block); setMenuOpen(false); await load(true); }
    else setError(sw ? 'Imeshindikana kusasisha usalama.' : 'Could not update safety settings.');
  }

  async function reportCounterpart() {
    const details = window.prompt(sw ? 'Eleza tatizo kwa kifupi:' : 'Briefly describe the concern:');
    if (details === null) return;
    const response = await fetch(api + '/safety', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'report', reason: 'other', details }),
    });
    setError(response.ok
      ? (sw ? 'Ripoti imetumwa kwa timu ya usalama.' : 'Report sent to the safety team.')
      : (sw ? 'Ripoti haikutumwa.' : 'The report could not be sent.'));
    setMenuOpen(false);
  }

  useEffect(() => {
    document.body.classList.add('chat-thread-open');
    return () => document.body.classList.remove('chat-thread-open');
  }, []);

  useEffect(() => {
    const shell = chatShellRef.current;
    if (!shell) return;

    const viewport = window.visualViewport;
    const initialHeight = viewport?.height ?? window.innerHeight;
    const syncToKeyboard = () => {
      const height = viewport?.height ?? window.innerHeight;
      const offsetTop = viewport?.offsetTop ?? 0;
      if (!embedded) {
        shell.style.top = `${Math.round(offsetTop)}px`;
        shell.style.height = `${Math.round(height)}px`;
      }
      setKeyboardOpen(initialHeight - height > 120);
      if (wasAtBottom.current) {
        window.requestAnimationFrame(() => {
          const panel = messagesPanelRef.current;
          if (panel) panel.scrollTop = panel.scrollHeight;
        });
      }
    };

    syncToKeyboard();
    viewport?.addEventListener('resize', syncToKeyboard);
    viewport?.addEventListener('scroll', syncToKeyboard);
    window.addEventListener('resize', syncToKeyboard);

    return () => {
      viewport?.removeEventListener('resize', syncToKeyboard);
      viewport?.removeEventListener('scroll', syncToKeyboard);
      window.removeEventListener('resize', syncToKeyboard);
      if (!embedded) {
        shell.style.removeProperty('top');
        shell.style.removeProperty('height');
      }
    };
  }, [conversation?.id, embedded]);

  useEffect(() => {
    const panel = messagesPanelRef.current;
    if (!panel) return;
    if (!initialScrollDone.current || wasAtBottom.current) {
      panel.scrollTo({
        top: panel.scrollHeight,
        behavior: initialScrollDone.current ? 'smooth' : 'auto',
      });
    }
    initialScrollDone.current = true;
  }, [messages.length]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  }, [draft]);

  async function send(payload: Record<string, string | number>, allowBusy = false): Promise<boolean> {
    if (busy && !allowBusy) return false;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${api}/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          contextConversationId: activeContextId ?? conversation?.id,
        }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || 'send_failed');
      await load(true);
      setProductPickerOpen(false);
      return true;
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : (sw ? 'Ujumbe haukutumwa.' : 'Message was not sent.'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || blockedByMe || conversation?.blockedMe) return;
    setDraft('');
    const sent = await send({ kind: 'text', body: text, ...(replyingTo ? { replyToMessageId: replyingTo.id } : {}) });
    if (!sent) setDraft((current) => current ? `${text}\n${current}` : text);
  }

  async function uploadPhoto(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      const blob = await compressChatImage(file);
      if (pendingPhoto?.url) URL.revokeObjectURL(pendingPhoto.url);
      setPendingPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError(sw ? 'Picha haikuweza kutayarishwa. Jaribu picha nyingine.' : 'Photo could not be prepared. Try another image.');
    } finally {
      setBusy(false);
    }
  }

  async function sendPendingPhoto() {
    if (!pendingPhoto || busy) return;
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.set('file', pendingPhoto.blob, 'chat-photo.webp');
      form.set('contextConversationId', activeContextId ?? conversation?.id ?? '');
      const uploadedResponse = await fetch(api + '/images', { method: 'POST', body: form });
      const uploaded = await uploadedResponse.json().catch(() => ({})) as { objectKey?: string; error?: string };
      if (!uploadedResponse.ok || !uploaded.objectKey) throw new Error(uploaded.error || 'photo_upload_failed');
      const sent = await send({ kind: 'image', objectKey: uploaded.objectKey }, true);
      if (!sent) throw new Error('photo_send_failed');
      URL.revokeObjectURL(pendingPhoto.url);
      setPendingPhoto(null);
    } catch {
      setError(sw ? 'Picha haikutumwa. Jaribu tena.' : 'Photo was not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function releaseMicrophone() {
    if (voiceTimerRef.current !== null) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }

  async function discardUploadedVoice() {
    const uploaded = uploadedVoice;
    if (!uploaded) return;
    setUploadedVoice(null);
    try {
      await fetch(`${api}/audio`, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          objectKey: uploaded.objectKey,
          contextConversationId: uploaded.contextConversationId,
        }),
      });
    } catch {
      // A storage cleanup task can collect the object if deletion is temporarily unavailable.
    }
  }

  function deleteVoicePreview() {
    void discardUploadedVoice();
    clearVoicePreview();
  }

  function clearVoicePreview() {
    if (voicePreviewUrlRef.current) URL.revokeObjectURL(voicePreviewUrlRef.current);
    voicePreviewUrlRef.current = null;
    setVoicePreviewUrl(null);
    setVoicePreviewBlob(null);
    setUploadedVoice(null);
    setVoiceDurationMs(0);
  }

  async function uploadVoiceNote(blob: Blob, durationMs: number) {
    if (blob.size < 1 || blob.size > 5 * 1024 * 1024) {
      setError(sw ? 'Voice note imezidi ukubwa wa 5 MB.' : 'Voice note must be 5 MB or smaller.');
      return;
    }
    setVoiceUploading(true);
    setError('');
    try {
      let uploadedVoiceFile = uploadedVoice;
      if (!uploadedVoiceFile) {
        const mimeType = (blob.type || 'audio/webm').split(';')[0].toLowerCase();
        const extension = mimeType === 'audio/mp4' ? 'm4a'
          : mimeType === 'audio/ogg' ? 'ogg'
            : mimeType === 'audio/aac' ? 'aac'
              : mimeType === 'audio/mpeg' ? 'mp3'
                : 'webm';
        const form = new FormData();
        form.set('file', new File([blob], `voice-note.${extension}`, { type: mimeType }));
        form.set('contextConversationId', activeContextId ?? conversation?.id ?? '');
        form.set('durationMs', String(Math.min(120000, Math.max(1, Math.round(durationMs)))));
        const response = await fetch(`${api}/audio`, { method: 'POST', body: form });
        const result = await response.json().catch(() => ({})) as {
          objectKey?: string;
          mimeType?: string;
          durationMs?: number;
          sizeBytes?: number;
          contextConversationId?: string;
          error?: string;
        };
        if (!response.ok || !result.objectKey || !result.mimeType || !result.sizeBytes || !result.durationMs) {
          throw new Error(result.error || 'audio_upload_failed');
        }
        const resolvedContextId = result.contextConversationId ?? activeContextId ?? conversation?.id;
        if (!resolvedContextId) throw new Error('invalid_context');
        setContextConversationId(resolvedContextId);
        uploadedVoiceFile = {
          objectKey: result.objectKey,
          mimeType: result.mimeType,
          sizeBytes: result.sizeBytes,
          durationMs: result.durationMs,
          contextConversationId: resolvedContextId,
        };
        setUploadedVoice(uploadedVoiceFile);
      }

      const sent = await send({
        kind: 'audio',
        objectKey: uploadedVoiceFile.objectKey,
        mimeType: uploadedVoiceFile.mimeType,
        durationMs: uploadedVoiceFile.durationMs,
        sizeBytes: uploadedVoiceFile.sizeBytes,
        ...(replyingTo ? { replyToMessageId: replyingTo.id } : {}),
      }, true);
      if (!sent) throw new Error('audio_send_failed');
      clearVoicePreview();
      setReplyingTo(null);
    } catch (voiceError) {
      setError(voiceError instanceof Error ? voiceError.message : (sw ? 'Voice note haikutumwa.' : 'Voice note could not be sent.'));
    } finally {
      setVoiceUploading(false);
    }
  }

  async function startVoiceRecording(mode: 'preview' | 'hold') {
    if (voiceRecording || voiceUploading || busy) return;
    if (!window.isSecureContext) {
      setError(sw ? 'Voice note inahitaji ukurasa salama wa HTTPS. Fungua ChuoBasket kupitia https://.' : 'Voice notes require a secure HTTPS page. Open ChuoBasket using https://.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(sw ? 'Kivinjari hiki hakina huduma ya kurekodi sauti. Sasisha Chrome au tumia kivinjari kingine cha kisasa.' : 'This browser cannot record audio. Update Chrome or try another modern browser.');
      return;
    }

    if (uploadedVoice) void discardUploadedVoice();
    clearVoicePreview();
    setError('');
    setMicrophoneRequesting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      setMicrophoneGranted(true);
      if (mode === 'hold' && holdPointerRef.current === null) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const preferred = candidates.find((type) => MediaRecorder.isTypeSupported(type));
      let recorder: MediaRecorder;
      try {
        recorder = preferred
          ? new MediaRecorder(stream, { mimeType: preferred, audioBitsPerSecond: 48000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 48000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recordedChunksRef.current = [];
      voiceModeRef.current = mode;
      voiceStopActionRef.current = mode === 'hold' ? 'send' : 'preview';
      voiceStartedAtRef.current = Date.now();
      setVoiceDurationMs(0);
      setVoiceLocked(false);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordedChunksRef.current.push(event.data);
      };
      recorder.onerror = (event) => {
        const mediaError = (event as Event & { error?: { name?: string } }).error;
        const errorName = mediaError?.name ?? '';
        voiceStopActionRef.current = 'cancel';
        releaseMicrophone();
        setVoiceRecording(false);
        setVoiceLocked(false);
        setError(errorName === 'NotAllowedError'
          ? (sw ? 'Ruhusa ya microphone imekataliwa na kivinjari. Fungua Site settings na uweke Microphone kuwa Allow.' : 'The browser denied microphone access. Open Site settings and set Microphone to Allow.')
          : errorName === 'NotReadableError'
            ? (sw ? 'Microphone imeshikiliwa na programu nyingine. Funga programu zinazotumia sauti kisha ujaribu tena.' : 'The microphone is busy in another app. Close apps using audio and try again.')
            : (sw ? 'Rekodi imesimama bila kutarajia. Hakikisha microphone inafanya kazi, kisha jaribu tena.' : 'Recording stopped unexpectedly. Check that the microphone is working, then try again.'));
      };
      recorder.onstop = () => {
        const elapsed = Math.min(120000, Math.max(1, Date.now() - voiceStartedAtRef.current));
        const sourceType = recorder.mimeType || recordedChunksRef.current[0]?.type || 'audio/webm';
        const baseType = sourceType.split(';')[0].toLowerCase();
        const blob = new Blob(recordedChunksRef.current, { type: baseType });
        const stopAction = voiceStopActionRef.current;
        recordedChunksRef.current = [];
        mediaRecorderRef.current = null;
        releaseMicrophone();
        setVoiceRecording(false);
        setVoiceLocked(false);
        setVoiceDurationMs(elapsed);

        if (stopAction === 'cancel') return;
        if (!blob.size) {
          setError(sw ? 'Hakuna sauti iliyorekodiwa. Jaribu tena.' : 'No audio was recorded. Please try again.');
          return;
        }
        const previewUrl = URL.createObjectURL(blob);
        voicePreviewUrlRef.current = previewUrl;
        setVoicePreviewUrl(previewUrl);
        setVoicePreviewBlob(blob);
        if (stopAction === 'send') {
          // Keep a retryable preview visible if upload or message creation fails.
          void uploadVoiceNote(blob, elapsed);
          return;
        }
      };

      recorder.start(250);
      setVoiceRecording(true);
      voiceTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - voiceStartedAtRef.current;
        setVoiceDurationMs(Math.min(120000, elapsed));
        if (elapsed >= 120000 && mediaRecorderRef.current?.state === 'recording') {
          voiceStopActionRef.current = 'preview';
          mediaRecorderRef.current.stop();
        }
      }, 250);
    } catch (recordingError) {
      releaseMicrophone();
      setVoiceRecording(false);
      const errorName = recordingError instanceof DOMException
        ? recordingError.name
        : recordingError && typeof recordingError === 'object' && 'name' in recordingError
          ? String((recordingError as { name?: unknown }).name ?? '')
          : '';
      const permissionDenied = errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError' || errorName === 'SecurityError';
      const noDevice = errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError';
      const deviceBusy = errorName === 'NotReadableError' || errorName === 'TrackStartError';
      setError(!window.isSecureContext
        ? (sw ? 'Tumia HTTPS kuruhusu microphone.' : 'Use HTTPS to enable microphone access.')
        : permissionDenied
          ? (sw
            ? 'Kivinjari kimezuia microphone. Gusa alama ya kufuli karibu na anwani, fungua Site settings, weka Microphone kuwa Allow kisha refresh ukurasa na ujaribu tena.'
            : 'Your browser is blocking the microphone. Tap the lock icon beside the address, open Site settings, set Microphone to Allow, refresh this page, then try again.')
          : noDevice
            ? (sw ? 'Hakuna microphone iliyopatikana kwenye kifaa hiki. Unganisha au washa microphone kisha ujaribu tena.' : 'No microphone was found. Connect or enable a microphone, then try again.')
            : deviceBusy
              ? (sw ? 'Microphone inatumiwa na programu nyingine au haipatikani. Funga programu nyingine zinazotumia sauti kisha jaribu tena.' : 'The microphone is busy or unavailable. Close other apps using audio and try again.')
              : (sw ? 'Microphone imeruhusiwa lakini kurekodi kumeanza kwa hitilafu. Jaribu kusasisha kivinjari.' : 'Microphone permission was granted, but recording could not start. Try updating your browser.'));
    } finally {
      setMicrophoneRequesting(false);
    }
  }

  function stopVoiceRecording(action: 'preview' | 'send' | 'cancel') {
    voiceStopActionRef.current = action;
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      releaseMicrophone();
      setVoiceRecording(false);
      setVoiceLocked(false);
    }
  }

  function handleHoldPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (voiceRecording || voiceUploading || busy) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    holdPointerRef.current = event.pointerId;
    holdOriginRef.current = { x: event.clientX, y: event.clientY };
    void startVoiceRecording('hold');
  }

  function handleHoldPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (holdPointerRef.current !== event.pointerId || !holdOriginRef.current || !voiceRecording) return;
    const deltaX = event.clientX - holdOriginRef.current.x;
    const deltaY = event.clientY - holdOriginRef.current.y;
    if (deltaX < -75) {
      holdPointerRef.current = null;
      stopVoiceRecording('cancel');
      setError(sw ? 'Voice note imefutwa.' : 'Voice note cancelled.');
    } else if (deltaY < -70) {
      setVoiceLocked(true);
    }
  }

  function handleHoldPointerUp(event: PointerEvent<HTMLButtonElement>) {
    if (holdPointerRef.current !== event.pointerId) return;
    holdPointerRef.current = null;
    holdOriginRef.current = null;
    if (voiceStopActionRef.current === 'cancel') return;
    if (!voiceLocked) stopVoiceRecording('send');
  }

  useEffect(() => {
    if (!voiceRecording) return;
    const stopWhenHidden = () => {
      if (document.visibilityState !== 'hidden') return;
      holdPointerRef.current = null;
      voiceStopActionRef.current = 'cancel';
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
        return;
      }
      if (voiceTimerRef.current !== null) {
        window.clearInterval(voiceTimerRef.current);
        voiceTimerRef.current = null;
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      setVoiceRecording(false);
      setVoiceLocked(false);
    };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => document.removeEventListener('visibilitychange', stopWhenHidden);
  }, [voiceRecording]);

  useEffect(() => {
    try {
      setDataSaver(window.localStorage.getItem('chuobasket:data-saver') === 'true');
    } catch {
      setDataSaver(false);
    }
    return () => {
      releaseMicrophone();
      if (voicePreviewUrlRef.current) URL.revokeObjectURL(voicePreviewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('chuobasket:data-saver', String(dataSaver));
    } catch {
      // The messaging UI remains usable when browser storage is unavailable.
    }
  }, [dataSaver]);

  async function openProducts() {
    setProductPickerOpen(true);
    try {
      const response = await fetch('/api/messages/share-products', { cache: 'no-store' });
      if (!response.ok) throw new Error('products_failed');
      const data = await response.json() as { products: Product[] };
      setProducts(data.products);
    } catch {
      setError(sw ? 'Imeshindikana kupakia bidhaa zako.' : 'Could not load your products.');
    }
  }

  async function toggleReservation() {
    if (!conversation || !conversation.listingId || conversation.isWanted || conversation.isBuyer || reservationBusy) return;

    const nextReserved = !conversation.listingReserved;
    setReservationBusy(true);
    setError('');

    try {
      const response = await fetch(`/api/listings/${conversation.listingId}/reserve`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isReserved: nextReserved }),
      });
      const result = await response.json().catch(() => ({})) as { isReserved?: boolean; error?: string };
      if (!response.ok || typeof result.isReserved !== 'boolean') {
        throw new Error(result.error || 'reservation_update_failed');
      }
      setConversation((current) => current
        ? { ...current, listingReserved: result.isReserved! }
        : current);
    } catch {
      setError(sw ? 'Imeshindikana kusasisha hali ya bidhaa.' : 'Could not update product availability.');
    } finally {
      setReservationBusy(false);
    }
  }

  if (!conversation) {
    return (
      <main ref={chatShellRef} className={embedded ? "chat-thread-shell flex h-full min-h-0 w-full flex-col overflow-hidden bg-white px-4" : "chat-thread-shell fixed inset-0 z-[70] flex h-[100dvh] min-h-0 w-full max-w-none flex-col overflow-hidden bg-white px-4 pt-[max(1rem,env(safe-area-inset-top))]"}>
        <header className="flex min-h-12 items-center justify-between gap-2">
          <Link className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#059669]" href="/messages">
            <ArrowLeft className="size-4" />
            {sw ? 'Rudi kwenye chats' : 'Back to chats'}
          </Link>
          <div className="flex items-center gap-2">
            <button aria-label={sw ? "Tafuta kwenye mazungumzo" : "Search conversation"} className="flex size-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100" onClick={() => setSearchOpen((open) => !open)} type="button"><Search className="size-4" /></button>
        <AppearanceControl compact />
            <Link aria-label={sw ? 'Toka kwenye ujumbe' : 'Exit messages'} className="flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600" href="/"><House className="size-4" /></Link>
          </div>
        </header>
        <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {error || (sw ? 'Inafungua mazungumzo…' : 'Opening conversation…')}
        </div>
      </main>
    );
  }

  const isOwn = (message: ChatMessage) => message.senderId === currentUserId;
  const statusLabel = conversation.isWanted
    ? (sw ? 'OMBI LIMEUNGANISHWA' : 'WANTED REQUEST')
    : conversation.listingStatus === 'sold'
    ? (sw ? 'IMEUZWA' : 'SOLD')
    : conversation.listingStatus === 'published' && conversation.listingReserved
      ? (sw ? 'IMEHIFADHIWA' : 'RESERVED')
      : conversation.listingStatus === 'published'
        ? (sw ? 'INAPATIKANA' : 'AVAILABLE')
        : (sw ? 'IMEFICHWA' : 'UNAVAILABLE');

  const visibleMessages = searchTerm.trim()
    ? messages.filter((message) => [message.body ?? '', message.sharedListingTitle ?? ''].join(' ').toLowerCase().includes(searchTerm.trim().toLowerCase()))
    : messages;

  return (
    <main ref={chatShellRef} className={embedded ? "chat-thread-shell flex h-full min-h-0 w-full flex-col overflow-hidden border-0 bg-white shadow-none" : "chat-thread-shell fixed inset-0 z-[70] mx-auto flex h-[100dvh] min-h-0 w-full max-w-none flex-col overflow-hidden border-0 bg-white shadow-none"}>
      <header className={styles.threadHeader + " relative flex min-h-[68px] shrink-0 items-center gap-3 border-b border-[#E2E8F0] bg-white px-3 py-3 sm:gap-4 sm:px-6"}>
        <Link aria-label={sw ? 'Rudi kwenye chats' : 'Back to chats'} className="flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100" href="/messages"><ArrowLeft className="size-5" /></Link>
        <Link aria-label={sw ? 'Fungua wasifu wa muuzaji' : 'Open seller profile'} className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#059669] to-[#047857] text-sm font-black uppercase text-white ring-2 ring-emerald-500/10" href={'/seller/' + encodeURIComponent(conversation.counterpartUsername)}>
          {(conversation.buyerId === currentUserId ? conversation.sellerProfileImageUrl : conversation.buyerProfileImageUrl)
            ? <Image alt="" className="size-full object-cover" height={44} src={(conversation.buyerId === currentUserId ? conversation.sellerProfileImageUrl : conversation.buyerProfileImageUrl)!} unoptimized width={44} />
            : conversation.counterpartUsername.charAt(0)}
        </Link>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-extrabold text-slate-900 sm:text-[15px]" title={'@' + conversation.counterpartUsername}>{formatDisplayName(conversation.counterpartUsername)}</span>
          <span aria-live="polite" className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500">
            <span className={"size-2 shrink-0 rounded-full " + (conversation.counterpartOnline ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,.12)]" : "bg-slate-300")} />
            <span className="truncate">
              {conversation.counterpartTyping
                ? (sw ? "Anaandika…" : "Typing…")
                : conversation.counterpartOnline
                  ? (sw ? "Yupo mtandaoni" : "Online")
                  : conversation.counterpartLastSeenAt
                    ? (sw ? "Mara ya mwisho " : "Last seen ") + new Date(conversation.counterpartLastSeenAt).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
                    : (sw ? "Mazungumzo ya faragha" : "Private conversation")}
            </span>
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button aria-label={sw ? "Tafuta ujumbe" : "Search messages"} aria-expanded={searchOpen} className="flex size-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-emerald-700" onClick={() => setSearchOpen((open) => !open)} title={sw ? "Tafuta kwenye chat" : "Search this chat"} type="button"><Search className="size-[18px]" /></button>
          <AppearanceControl compact />
          <Link aria-label={sw ? 'Rudi ChuoBasket' : 'Exit to ChuoBasket'} className="flex size-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100" href="/"><House className="size-4" /></Link>
          <button aria-label={sw ? 'Chaguo zaidi' : 'More options'} aria-expanded={menuOpen} className="flex size-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100" onClick={() => setMenuOpen((open) => !open)} title={sw ? "Chaguo zaidi" : "More options"} type="button"><MoreHorizontal className="size-5" /></button>
        </div>
        {menuOpen && (
          <div className="absolute right-3 top-full z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl">
            <Link className="block rounded-xl px-3 py-3 text-xs font-extrabold text-slate-800 transition hover:bg-pink-50 hover:text-pink-700" href="/trust" onClick={() => setMenuOpen(false)}>
              <span className="block">{sw ? 'Usalama na msaada' : 'Safety & help'}</span>
              <span className="mt-1 block text-[10px] font-medium text-slate-400">{sw ? 'Ripoti tatizo na soma vidokezo vya usalama' : 'Report a concern and read safety guidance'}</span>
            </Link>
            <Link className="block rounded-xl px-3 py-3 text-xs font-extrabold text-slate-800 transition hover:bg-blue-50 hover:text-blue-700" href="/help" onClick={() => setMenuOpen(false)}>
              {sw ? 'Kituo cha msaada' : 'Help centre'}
            </Link>
            <button className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-extrabold text-rose-700 transition hover:bg-rose-50" onClick={() => void setUserBlock(!blockedByMe)} type="button"><Ban className="size-4" />{blockedByMe ? (sw ? "Ondoa zuio" : "Unblock user") : (sw ? "Zuia mtumiaji" : "Block user")}</button>
            <button className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-extrabold text-rose-700 transition hover:bg-rose-50" onClick={() => void reportCounterpart()} type="button"><Flag className="size-4" />{sw ? "Ripoti mtumiaji" : "Report user"}</button>
            <Link className="block rounded-xl px-3 py-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50" href="/terms" onClick={() => setMenuOpen(false)}>
              {sw ? 'Masharti ya huduma' : 'Terms of service'}
            </Link>
            <button
              className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-xs font-extrabold text-slate-800 transition hover:bg-slate-50"
              onClick={() => setDataSaver((value) => !value)}
              type="button"
            >
              <span>{sw ? 'Data Saver' : 'Data Saver'}</span>
              <span className="text-[10px] font-bold text-[#008069]">{dataSaver ? (sw ? 'Imewashwa' : 'On') : (sw ? 'Imezimwa' : 'Off')}</span>
            </button>
          </div>
        )}
      </header>

      {conversation.contexts.length > 1 && (
        <div className="shrink-0 border-b border-slate-100 bg-white px-3 py-2 sm:px-5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-400">{sw ? 'Bidhaa zinazozungumziwa' : 'Products discussed'}</p>
            <span className="text-[9px] font-semibold text-slate-400">{conversation.contexts.length}</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {conversation.contexts.map((item) => {
              const active = item.conversationId === activeContextId;
              return (
                <button
                  aria-pressed={active}
                  className={'flex max-w-[210px] shrink-0 items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition ' + (active ? 'border-[#059669] bg-emerald-50' : 'border-[#E2E8F0] bg-white hover:border-slate-300')}
                  key={item.conversationId}
                  disabled={busy || voiceRecording || voiceUploading}
                  onClick={() => setContextConversationId(item.conversationId)}
                  type="button"
                >
                  {item.imageUrl
                    ? <Image alt="" className="size-8 shrink-0 rounded-lg object-cover" height={32} src={item.imageUrl} unoptimized width={32} />
                    : <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Package className="size-4" /></span>}
                  <span className="min-w-0">
                    <span className="block truncate text-[10px] font-extrabold text-slate-800">{item.title}</span>
                    <span className="mt-0.5 block truncate text-[9px] text-slate-500">TSh {Number(item.priceTsh || 0).toLocaleString('en-TZ')}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <section className="mx-0 mt-3 shrink-0 rounded-xl border border-divider bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link aria-label={sw ? 'Fungua bidhaa' : 'Open product'} className="flex min-w-0 flex-1 items-center gap-3" href={conversation.listingId ? `/listing/${conversation.listingId}` : `/wanted/${conversation.wantedProductId}`}>
            {conversation.listingImage
              ? <Image alt="" className="size-11 shrink-0 rounded-lg border border-[#E2E8F0] bg-slate-50 object-cover" height={44} src={conversation.listingImage} unoptimized width={44} />
              : <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-slate-50 text-emerald-700"><Package className="size-4" /></span>}
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 flex-1 basis-full truncate text-[13px] font-extrabold text-slate-900 sm:basis-auto">{conversation.listingTitle}</span>
              <span className="shrink-0 text-sm font-black text-[#059669]">TSh {conversation.listingPriceTsh.toLocaleString('en-TZ')}</span>
              <span className={'shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ' + (conversation.listingStatus === 'sold' ? 'bg-slate-100 text-slate-500' : conversation.listingReserved ? 'bg-amber-50 text-amber-700' : conversation.listingStatus === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{statusLabel}</span>
              {!conversation.isWanted && conversation.listingId && conversation.listingStatus === 'sold' && (
                conversation.isBuyer && conversation.hasReviewed
                  ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">✓ {sw ? 'Imepitiwa' : 'Reviewed'}</span>
                  : conversation.isBuyer
                    ? <button aria-expanded={reviewOpen} className={'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold transition ' + (reviewOpen ? 'border-emerald-300 bg-emerald-100 text-emerald-800' : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50')} onClick={() => setReviewOpen((open) => !open)} type="button">☆ {sw ? 'Tathmini muuzaji' : 'Review seller'}</button>
                    : <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">✓ {sw ? 'Imeuzwa' : 'Sold'}</span>
              )}
            </span>
          </Link>
          <button
            aria-expanded={offersOpen}
            className={'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-extrabold transition ' + (offersOpen ? 'border-[#047857] bg-[#059669] text-white' : 'border-[#E2E8F0] bg-white text-[#059669] hover:border-[#059669] hover:bg-emerald-50')}
            onClick={() => setOffersOpen((open) => !open)}
            type="button"
          >
            <HandshakeIcon />
            {sw ? 'Zungumza bei' : 'Price Offers'}
          </button>
        </div>
        {offersOpen && (
          <div className="mt-2.5 max-h-[42dvh] space-y-2 overflow-y-auto border-t border-[#E2E8F0] pt-2.5">
            {Boolean(conversation.listingId) && !conversation.isWanted && !conversation.isBuyer && conversation.listingStatus === 'published' && (
              <div className="flex justify-end">
                <button
                  className={`inline-flex min-h-8 items-center justify-center rounded-lg border px-3 py-2 text-[10px] font-extrabold transition disabled:opacity-50 ${conversation.listingReserved ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}
                  disabled={reservationBusy}
                  onClick={() => void toggleReservation()}
                  type="button"
                >
                  {reservationBusy
                    ? (sw ? 'Inasasisha…' : 'Updating…')
                    : conversation.listingReserved
                      ? (sw ? 'Weka ipatikane tena' : 'Mark available')
                      : (sw ? 'Weka imehifadhiwa' : 'Mark reserved')}
                </button>
              </div>
            )}
            {!conversation.isWanted && conversation.listingId && (
              <TransactionPanel conversationId={activeContextId ?? conversation.id} listingId={conversation.listingId} currentUserId={currentUserId} />
            )}
            <ChatPriceNegotiation conversationId={activeContextId ?? conversation.id} currentUserId={currentUserId} />
            {!conversation.isWanted && conversation.listingId && conversation.listingStatus === 'sold' && !conversation.isBuyer && (
              <p className="px-1 text-[10px] leading-4 text-slate-500">{sw ? 'Bidhaa imewekewa alama ya kuuzwa. Mnunuzi anaweza sasa kutoa tathmini yake ya muuzaji ndani ya mazungumzo haya.' : 'Item marked as sold. The buyer can now leave a seller review directly in this conversation.'}</p>
            )}
          </div>
        )}
        {reviewOpen && conversation.isBuyer && !conversation.hasReviewed && conversation.listingId && conversation.listingStatus === 'sold' && (
          <div className="mt-2.5 border-t border-[#E2E8F0] pt-2.5">
            <SellerReviewForm listingId={conversation.listingId} listingTitle={conversation.listingTitle} username={conversation.sellerUsername} />
          </div>
        )}
      </section>

      {searchOpen && (
        <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 bg-white px-3 py-2 sm:px-5">
          <Search className="size-4 shrink-0 text-slate-400" />
          <input autoFocus aria-label={sw ? "Tafuta ujumbe" : "Search messages"} className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-emerald-500" onChange={(event) => setSearchTerm(event.target.value)} placeholder={sw ? "Tafuta ujumbe ndani ya chat…" : "Search messages in this chat…"} value={searchTerm} />
          <span className="text-[10px] text-slate-400">{searchTerm ? visibleMessages.length : messages.length}</span>
          <button aria-label={sw ? "Funga utafutaji" : "Close search"} className="flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => { setSearchOpen(false); setSearchTerm(''); }} type="button"><X className="size-4" /></button>
        </div>
      )}
      {(blockedByMe || conversation.blockedMe) && (
        <div className="shrink-0 border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-xs font-semibold text-rose-800">
          {sw ? "Ujumbe umezuiwa kwa sababu moja ya akaunti imezuia nyingine." : "Messaging is paused because one participant has blocked the other."}
        </div>
      )}
      <section
        aria-live="polite"
        className={styles.messageCanvas + " min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5 sm:py-5 lg:px-6"}
        onScroll={(event) => {
          const panel = event.currentTarget;
          wasAtBottom.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 120;
        }}
        ref={messagesPanelRef}
      >
        <div className="mx-auto flex w-full max-w-[780px] flex-col gap-3 sm:gap-4">
        <div className="mx-auto mb-1 max-w-xl rounded-xl border border-blue-100 bg-blue-50/80 px-4 py-2.5 text-center text-[10px] leading-4 text-blue-800">{sw ? 'Kabla ya kulipa, kagua bidhaa na kutana sehemu salama ya wazi.' : 'Inspect the item before paying and meet in a safe public place.'}</div>
        {conversation.counterpartTyping && <div className="mx-auto w-fit rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold text-slate-500 shadow-sm">{sw ? "Anaandika…" : "Typing…"}</div>}
        {visibleMessages.length === 0 && searchTerm.trim() && <p className="py-6 text-center text-xs text-slate-500">{sw ? "Hakuna ujumbe unaolingana na utafutaji." : "No messages match your search."}</p>}
        {visibleMessages.map((message, index) => {
          const previous = messages[index - 1];
          const showDay = !previous || messageDayKey(previous.createdAt) !== messageDayKey(message.createdAt);
          const own = isOwn(message);
          return (
            <div className="space-y-2" key={message.id}>
              {showDay && (
                <div className="flex justify-center py-2">
                  <span className="rounded-full border border-white/80 bg-white/85 px-3 py-1 text-[9px] font-bold text-slate-500 shadow-sm">
                    {messageDayLabel(message.createdAt, locale)}
                  </span>
                </div>
              )}
              <div className={`group relative flex items-end gap-2 ${own ? 'justify-end' : 'justify-start'}`}>
                {!own && (
                  <Link aria-label={sw ? 'Fungua wasifu wa mtumiaji' : 'Open user profile'} className="mb-1 flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#059669] to-[#047857] text-[10px] font-black uppercase text-white shadow-sm" href={'/seller/' + encodeURIComponent(message.senderUsername)}>
                    {message.senderProfileImageUrl
                      ? <Image alt="" className="size-full object-cover" height={28} src={message.senderProfileImageUrl} unoptimized width={28} />
                      : message.senderUsername.charAt(0)}
                  </Link>
                )}
                <article className={`relative max-w-[88%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[86%] xl:max-w-[80%] 2xl:max-w-[76%] ${own ? 'rounded-br-sm bg-[#059669] text-white' : 'rounded-bl-sm border border-[#E2E8F0] bg-white text-slate-900'}`}>
                  {message.replyToBody && (
                    <div className={'mb-2 rounded-lg border-l-2 px-2.5 py-1.5 text-[10px] ' + (own ? 'border-white/60 bg-white/15 text-white/80' : 'border-amber-400 bg-slate-50 text-slate-600')}>
                      <span className="block font-extrabold">{sw ? 'Umejibu ujumbe' : 'Replying to'}</span>
                      <span className="mt-0.5 block line-clamp-2">{message.replyToBody}</span>
                    </div>
                  )}
                  {message.kind === 'image' && message.imageUrl ? (
                    dataSaver && !loadedImageIds.has(message.id)
                      ? <button className="flex min-h-28 w-full min-w-[190px] flex-col items-center justify-center gap-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-600" onClick={() => setLoadedImageIds((current) => new Set(current).add(message.id))} type="button"><ImagePlus className="size-5" />{sw ? 'Gusa kupakia picha' : 'Tap to load photo'}</button>
                      : <a href={message.imageUrl} rel="noreferrer" target="_blank"><Image alt={sw ? 'Picha iliyotumwa kwenye chat' : 'Photo shared in chat'} className="max-h-72 w-full rounded-xl object-cover" height={300} src={message.imageUrl} unoptimized width={380} /></a>
                  ) : null}
                  {message.kind === 'audio' && message.audioUrl ? <VoiceNotePlayer durationMs={message.audioDurationMs ?? null} locale={locale} src={message.audioUrl} /> : null}
                  {message.kind === 'product' ? (
                    <Link className={`block min-w-[180px] rounded-xl p-2.5 ${own ? 'bg-white/10' : 'bg-slate-50'}`} href={message.sharedListingId ? `/listing/${message.sharedListingId}` : '/'}><span className="flex items-center gap-2 text-[10px] font-bold"><Package className="size-3.5" />{sw ? 'Bidhaa iliyoshirikishwa' : 'Shared product'}</span><span className="mt-1 block text-xs font-extrabold">{message.sharedListingTitle || (sw ? 'Bidhaa haipatikani' : 'Product unavailable')}</span>{message.sharedListingPriceTsh !== null && <span className="mt-1 block text-xs font-black">TSh {message.sharedListingPriceTsh.toLocaleString('en-TZ')}</span>}</Link>
                  ) : null}
                  {message.kind === 'text' && <p className={'whitespace-pre-wrap break-words text-[14px] leading-[1.65] ' + (message.deleted ? 'italic ' + (own ? 'text-white/70' : 'text-slate-400') : '')}>{message.deleted ? (sw ? 'Ujumbe umefutwa' : 'This message was deleted') : message.body}</p>}
                  <div className={`mt-2 flex items-center justify-end gap-1.5 text-[9px] ${own ? 'text-emerald-50/80' : 'text-slate-400'}`}>
                    <span>{new Date(message.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</span>
                    {own && (
                      <span aria-label={message.readAt ? (sw ? 'Imesomwa' : 'Read') : message.deliveredAt ? (sw ? 'Imefikishwa' : 'Delivered') : (sw ? 'Imetumwa' : 'Sent')} className={message.readAt ? 'font-black text-white' : message.deliveredAt ? 'font-bold text-white/80' : 'font-medium text-white/60'}>
                        {message.readAt || message.deliveredAt ? '✓✓' : '✓'}
                      </span>
                    )}
                  </div>
                  {Boolean(message.reactions?.length) && <div className="mt-1 flex flex-wrap gap-1">{Object.entries((message.reactions ?? []).reduce<Record<string, number>>((map, reaction) => { map[reaction.emoji] = (map[reaction.emoji] ?? 0) + 1; return map; }, {})).map(([emoji, count]) => <button key={emoji} className="rounded-full border border-slate-200 bg-white/90 px-2 py-1 text-[10px] shadow-sm" onClick={() => void runMessageAction({ action: "react", messageId: message.id, emoji })} type="button">{emoji} {count}</button>)}</div>}
                  {reactionTarget === message.id && <div className="mt-1 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">{["👍", "❤️", "😂", "😮", "🙏", "🔥", "👏", "😢"].map((emoji) => <button key={emoji} aria-label={emoji} className="flex size-8 items-center justify-center rounded-lg hover:bg-slate-100" onClick={() => { void runMessageAction({ action: "react", messageId: message.id, emoji }); setReactionTarget(null); }} type="button">{emoji}</button>)}</div>}
                </article>
                <div
                  aria-label={sw ? 'Vitendo vya ujumbe' : 'Message actions'}
                  className={`pointer-events-none absolute -top-3.5 z-10 flex items-center gap-0.5 rounded-full border border-[#E2E8F0] bg-white p-0.5 opacity-0 shadow-md transition-opacity duration-150 focus-within:pointer-events-auto focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 ${own ? 'right-3' : 'left-11'}`}
                >
                  <button
                    aria-label={sw ? 'Jibu ujumbe huu' : 'Reply to this message'}
                    className="flex size-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-emerald-700"
                    onClick={() => { setReplyingTo(message); textareaRef.current?.focus(); }}
                    type="button"
                  ><Reply className="size-3.5" /></button>
                  <button aria-label={sw ? "Ongeza reaction" : "Add reaction"} className="flex size-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-amber-600" onClick={() => setReactionTarget(reactionTarget === message.id ? null : message.id)} type="button"><Smile className="size-3.5" /></button>
                  <button aria-label={sw ? "Forward ujumbe" : "Forward message"} className="flex size-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-blue-600" onClick={() => void openForward(message)} type="button"><Forward className="size-3.5" /></button>
                  <button aria-label={sw ? "Futa kwangu" : "Delete for me"} className="flex size-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-rose-600" onClick={() => { if (window.confirm(sw ? "Ufute ujumbe huu kwako?" : "Delete this message for you?")) void runMessageAction({ action: "delete_me", messageId: message.id }); }} type="button"><Trash2 className="size-3.5" /></button>
                  {own && <button aria-label={sw ? "Futa kwa wote" : "Delete for everyone"} className="flex size-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-rose-700" onClick={() => { if (window.confirm(sw ? "Ujumbe huu ufutwe kwa washiriki wote?" : "Delete this message for everyone?")) void runMessageAction({ action: "delete_everyone", messageId: message.id }); }} type="button"><X className="size-3.5" /></button>}
                </div>
              </div>
            </div>
          );
        })}
        <div className="h-2" />
        </div>
      </section>

      {voiceRecording && (
        <div className="shrink-0 border-t border-rose-100 bg-rose-50 px-4 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs font-extrabold text-rose-700"><span className="size-2 animate-pulse rounded-full bg-rose-600" />{sw ? 'Inarekodi' : 'Recording'} · {Math.floor(voiceDurationMs / 60000)}:{Math.floor((voiceDurationMs % 60000) / 1000).toString().padStart(2, '0')}</span>
            <span className="text-[10px] text-rose-600">{voiceLocked ? (sw ? 'Imelockiwa' : 'Locked') : voiceModeRef.current === 'hold' ? (sw ? 'Achia kutuma · Telezesha juu kufunga' : 'Release to send · Slide up to lock') : (sw ? 'Bonyeza Simamisha ukimaliza' : 'Tap Stop when finished')}</span>
          </div>
          {(voiceLocked || voiceModeRef.current === 'preview') && (
            <div className="mt-2 flex items-center justify-end gap-2">
              <button className="min-h-9 rounded-xl bg-white px-3 text-xs font-bold text-slate-600" onClick={() => stopVoiceRecording('cancel')} type="button">{sw ? 'Futa' : 'Cancel'}</button>
              <button className="min-h-9 rounded-xl bg-rose-600 px-3 text-xs font-extrabold text-white" onClick={() => stopVoiceRecording('preview')} type="button">{sw ? 'Simamisha' : 'Stop'}</button>
            </div>
          )}
        </div>
      )}

      {voicePreviewUrl && voicePreviewBlob && !voiceRecording && (
        <div className="shrink-0 border-t border-slate-100 bg-[#f7f9fc] px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1"><VoiceNotePlayer durationMs={voiceDurationMs} locale={locale} src={voicePreviewUrl} /></div>
            <button aria-label={sw ? 'Futa voice note' : 'Delete voice note'} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600" onClick={deleteVoicePreview} type="button"><X className="size-4" /></button>
            <button aria-label={sw ? 'Tuma voice note' : 'Send voice note'} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#059669] text-white transition hover:bg-[#047857] disabled:opacity-50" disabled={voiceUploading || busy} onClick={() => void uploadVoiceNote(voicePreviewBlob, voiceDurationMs)} type="button">{voiceUploading ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}</button>
          </div>
        </div>
      )}

      {error && <p className="shrink-0 border-t border-rose-100 bg-rose-50 px-4 py-2 text-[10px] text-rose-700" role="alert">{error}</p>}
      <form className={styles.chatComposer + " chat-composer shrink-0 border-t border-[#E2E8F0] bg-white px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3"} onSubmit={(event) => void submit(event)}>
        {replyingTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border-l-2 border-[#c28a12] bg-[#f7f9fc] px-3 py-2">
            <div className="min-w-0 flex-1"><p className="text-[10px] font-extrabold text-[#102d5b]">{sw ? 'Unajibu ujumbe' : 'Replying to message'}</p><p className="truncate text-[11px] text-slate-500">{replyingTo.body || (replyingTo.kind === 'image' ? (sw ? 'Picha' : 'Photo') : replyingTo.kind === 'audio' ? 'Voice note' : 'Shared product')}</p></div>
            <button aria-label={sw ? 'Ondoa reply' : 'Cancel reply'} className="flex size-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200" onClick={() => setReplyingTo(null)} type="button"><X className="size-3.5" /></button>
          </div>
        )}
        <div className={keyboardOpen ? 'hidden' : 'mb-2 flex flex-wrap items-center gap-1.5'}>
          <label className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 text-[11px] font-bold text-slate-600 transition hover:border-[#059669] hover:text-[#059669]" title={sw ? 'Tuma picha' : 'Send a photo'}>
            <span aria-hidden="true">🖼</span>{sw ? 'Picha' : 'Photo'}
            <input accept="image/*" className="sr-only" disabled={busy || voiceRecording || voiceUploading} onChange={(event) => { void uploadPhoto(event.target.files?.[0]); event.currentTarget.value = ''; }} type="file" />
          </label>
          <button className="flex h-8 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 text-[11px] font-bold text-slate-600 transition hover:border-[#059669] hover:text-[#059669] disabled:opacity-45" disabled={busy || voiceRecording || voiceUploading} onClick={() => void openProducts()} type="button"><span aria-hidden="true">🛍</span>{sw ? 'Bidhaa' : 'Attach Product'}</button>
          <button
            aria-label={microphoneRequesting
              ? (sw ? 'Inaomba ruhusa ya microphone' : 'Requesting microphone permission')
              : voiceRecording && voiceModeRef.current === 'preview'
                ? (sw ? 'Simamisha kurekodi' : 'Stop recording')
                : microphoneGranted
                  ? (sw ? 'Rekodi voice note' : 'Record voice note')
                  : (sw ? 'Ruhusu microphone na rekodi voice note' : 'Allow microphone and record a voice note')}
            title={microphoneRequesting
              ? (sw ? 'Subiri kidirisha cha ruhusa ya microphone' : 'Respond to the browser microphone permission prompt')
              : microphoneGranted
                ? (sw ? 'Rekodi voice note' : 'Record voice note')
                : (sw ? 'Gusa kuruhusu microphone kwenye kivinjari' : 'Tap to allow microphone in your browser')}
            className={'flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition disabled:opacity-45 ' + (voiceRecording && voiceModeRef.current === 'preview' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-[#059669] hover:text-[#059669]')}
            disabled={busy || voiceUploading || microphoneRequesting || (voiceRecording && voiceModeRef.current === 'hold')}
            onClick={() => {
              if (voiceRecording && voiceModeRef.current === 'preview') stopVoiceRecording('preview');
              else if (!voiceRecording) void startVoiceRecording('preview');
            }}
            type="button"
          >{microphoneRequesting ? <LoaderCircle className="size-4 animate-spin" /> : <span aria-hidden="true">🎤</span>}{sw ? 'Sauti' : 'Voice Note'}</button>
          <button
            aria-label={sw ? 'Shikilia kurekodi na kutuma' : 'Press and hold to record and send'}
            className="flex h-8 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 text-[11px] font-bold text-slate-600 transition hover:border-[#059669] hover:text-[#059669] disabled:opacity-45"
            disabled={busy || voiceUploading || (voiceRecording && voiceModeRef.current === 'preview')}
            onPointerDown={handleHoldPointerDown}
            onPointerMove={handleHoldPointerMove}
            onPointerUp={handleHoldPointerUp}
            onPointerCancel={() => { holdPointerRef.current = null; stopVoiceRecording('cancel'); }}
            style={{ touchAction: 'none' }}
            type="button"
          ><AudioLines className="size-4" /><span className="hidden sm:inline">{sw ? 'Shikilia' : 'Hold'}</span></button>
          <span className="ml-auto text-[9px] text-slate-400">{dataSaver ? (sw ? 'Data Saver' : 'Data Saver') : (sw ? 'Ujumbe salama' : 'Secure chat')}</span>
        </div>
        <div className="flex items-end gap-2">
          <textarea ref={textareaRef} aria-label={sw ? 'Andika ujumbe' : 'Write a message'} className="max-h-[120px] min-h-12 flex-1 resize-none rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[14px] leading-5 outline-none transition placeholder:text-slate-400 focus:border-[#059669] focus:bg-white focus:ring-4 focus:ring-emerald-500/10" maxLength={2000} disabled={voiceRecording || voiceUploading} onChange={(event) => setDraft(event.target.value)} onFocus={() => { wasAtBottom.current = true; window.requestAnimationFrame(() => { const panel = messagesPanelRef.current; if (panel) panel.scrollTo({ top: panel.scrollHeight, behavior: 'smooth' }); }); }} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder={sw ? 'Andika ujumbe…' : 'Write a message…'} rows={1} value={draft} />
          <button aria-label={sw ? 'Tuma ujumbe' : 'Send message'} className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#059669] text-white shadow-lg shadow-emerald-700/20 transition hover:bg-[#047857] disabled:opacity-50" disabled={busy || voiceRecording || voiceUploading || blockedByMe || conversation.blockedMe || !draft.trim()} type="submit">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}</button>
        </div>
        <p className={keyboardOpen ? 'hidden' : 'mt-2 pl-1 text-[9px] text-slate-400'}>{sw ? 'Enter kutuma · Shift + Enter kwa mstari mpya' : 'Enter to send · Shift + Enter for a new line'}</p>
      </form>

      {pendingPhoto && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/65 p-3 sm:items-center">
          <section aria-modal="true" className="w-full max-w-lg rounded-[24px] bg-white p-4 shadow-2xl" role="dialog" aria-labelledby="photo-preview-title">
            <div className="flex items-center justify-between"><h2 id="photo-preview-title" className="text-sm font-black text-slate-900">{sw ? "Hakiki picha kabla ya kutuma" : "Preview photo before sending"}</h2><button aria-label="Close" className="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600" onClick={() => { URL.revokeObjectURL(pendingPhoto.url); setPendingPhoto(null); }} type="button"><X className="size-4" /></button></div>
            <Image alt={sw ? "Picha unayotaka kutuma" : "Photo ready to send"} className="mx-auto mt-3 max-h-[55vh] w-full rounded-2xl object-contain" height={640} src={pendingPhoto.url} unoptimized width={800} />
            <div className="mt-4 flex justify-end gap-2"><button className="min-h-11 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700" onClick={() => { URL.revokeObjectURL(pendingPhoto.url); setPendingPhoto(null); }} type="button">{sw ? "Ghairi" : "Cancel"}</button><button className="min-h-11 rounded-xl bg-[#008069] px-5 text-xs font-black text-white disabled:opacity-50" disabled={busy} onClick={() => void sendPendingPhoto()} type="button">{busy ? (sw ? "Inatuma…" : "Sending…") : (sw ? "Tuma picha" : "Send photo")}</button></div>
          </section>
        </div>
      )}

      {forwardingMessage && (
        <div className="fixed inset-0 z-[105] flex items-end justify-center bg-slate-950/50 p-3 sm:items-center">
          <section aria-modal="true" className="w-full max-w-md rounded-[24px] bg-white p-4 shadow-2xl" role="dialog" aria-labelledby="forward-title">
            <div className="flex items-center justify-between"><h2 id="forward-title" className="text-sm font-black text-slate-900">{sw ? "Forward kwenda chat" : "Forward to chat"}</h2><button aria-label="Close" className="flex size-9 items-center justify-center rounded-xl bg-slate-100" onClick={() => setForwardingMessage(null)} type="button"><X className="size-4" /></button></div>
            <div className="mt-3 max-h-[55vh] space-y-1 overflow-y-auto">{forwardThreads.length ? forwardThreads.map((thread) => <button key={thread.id} className="flex min-h-12 w-full items-center rounded-xl px-3 text-left text-sm font-bold text-slate-800 hover:bg-slate-50" onClick={() => void sendForward(thread.id)} type="button">@{thread.counterpartUsername}</button>) : <p className="p-5 text-center text-xs text-slate-500">{sw ? "Hakuna chat nyingine ya kutuma." : "No other chats available."}</p>}</div>
          </section>
        </div>
      )}

      {productPickerOpen && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/40 p-3 sm:items-center"><section aria-modal="true" className="w-full max-w-md rounded-[24px] bg-white p-4 shadow-2xl" role="dialog"><div className="flex items-center justify-between"><div><h2 className="text-base font-black text-slate-900">{sw ? 'Shiriki bidhaa' : 'Share a product'}</h2><p className="mt-1 text-[10px] text-slate-500">{sw ? 'Chagua bidhaa iliyochapishwa na wewe.' : 'Choose one of your published listings.'}</p></div><button aria-label="Close" className="flex size-9 items-center justify-center rounded-xl bg-slate-100" onClick={() => setProductPickerOpen(false)} type="button"><X className="size-4" /></button></div><div className="mt-3 max-h-[55vh] space-y-2 overflow-y-auto">{products.length ? products.map((product) => <button className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-2 text-left transition hover:border-blue-300 hover:bg-[#e7f8f3]/40" key={product.id} onClick={() => void send({ kind: 'product', sharedListingId: product.id })} type="button">{product.imageUrl ? <Image alt="" className="size-12 rounded-lg object-cover" height={48} src={product.imageUrl} unoptimized width={48} /> : <span className="flex size-12 items-center justify-center rounded-lg bg-slate-100"><Package className="size-5 text-slate-500" /></span>}<span className="min-w-0 flex-1"><span className="block truncate text-xs font-extrabold text-slate-900">{product.title}</span><span className="mt-1 block text-xs font-black text-[#008069]">TSh {product.priceTsh.toLocaleString('en-TZ')}</span></span><Send className="size-4 text-blue-600" /></button>) : <p className="rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-500">{sw ? 'Huna bidhaa zilizochapishwa kwa sasa.' : 'You have no published listings to share.'}</p>}</div></section></div>}
    </main>
  );
}
