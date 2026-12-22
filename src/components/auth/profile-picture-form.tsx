'use client';

import Image from 'next/image';
import { useRef, useState, type ChangeEvent } from 'react';
import { useLocale } from 'next-intl';
import { Camera, LoaderCircle, UserRound } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';

async function compressProfileImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('unsupported_image');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('image_processing_failed');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.74, 0.66, 0.58, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', quality),
      );
      if (blob && blob.size <= 180 * 1024) return blob;
    }
    throw new Error('image_too_large');
  } finally {
    bitmap.close();
  }
}

export function ProfilePictureForm({
  initialImageUrl,
  username,
}: {
  initialImageUrl: string | null;
  username: string;
}) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState(initialImageUrl);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  async function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const blob = await compressProfileImage(file);
      const preview = URL.createObjectURL(blob);
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return preview;
      });
      const form = new FormData();
      form.set('file', blob, 'profile-picture.webp');
      const response = await fetch('/api/me/profile-picture', { method: 'POST', body: form });
      const result = (await response.json().catch(() => ({}))) as {
        profileImageUrl?: string;
        error?: string;
      };
      if (!response.ok || !result.profileImageUrl) throw new Error(result.error || 'upload_failed');
      setImageUrl(result.profileImageUrl);
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      setMessage(sw ? 'Picha ya profaili imehifadhiwa.' : 'Profile picture saved.');
      router.refresh();
    } catch (error) {
      setFailed(true);
      const name = error instanceof Error ? error.message : 'upload_failed';
      setMessage(
        name === 'image_too_large'
          ? sw
            ? 'Picha ni kubwa. Chagua picha nyingine.'
            : 'Image is too large. Choose another photo.'
          : sw
            ? 'Picha haikuhifadhiwa. Jaribu tena.'
            : 'Could not save profile picture. Try again.',
      );
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-wrap items-center gap-3 rounded-xl border border-divider bg-canvas-subtle p-3">
      <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-divider bg-white text-brand-700">
        {previewUrl || imageUrl ? (
          <Image
            alt={sw ? 'Picha yako ya profaili' : 'Your profile picture'}
            className="size-full object-cover"
            height={56}
            src={previewUrl ?? imageUrl!}
            unoptimized
            width={56}
          />
        ) : (
          <UserRound className="size-6" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-extrabold text-ink">
          {sw ? 'Picha ya profaili' : 'Profile picture'}
        </p>
        <p className="mt-0.5 text-[10px] font-bold text-ink-muted">@{username}</p>
        <p className="mt-1 text-[10px] leading-4 text-ink-muted">
          {sw
            ? 'Inaonekana kwenye chats na wasifu wako wa muuzaji. Picha hubadilishwa kuwa WebP na kubanwa chini ya 180 KB.'
            : 'Shown in chats and your public seller profile. Images are converted to WebP and compressed below 180 KB.'}
        </p>
        {message && (
          <p
            aria-live="polite"
            className={'mt-1 text-[10px] ' + (failed ? 'text-rose-600' : 'text-emerald-700')}
          >
            {message}
          </p>
        )}
      </div>
      <input
        accept="image/*"
        className="sr-only"
        onChange={(event) => void chooseImage(event)}
        ref={inputRef}
        type="file"
      />
      <button
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-2 text-[11px] font-extrabold text-white transition hover:bg-brand-800 disabled:opacity-60"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        type="button"
      >
        {busy ? (
          <LoaderCircle className="size-3.5 animate-spin" />
        ) : (
          <Camera className="size-3.5" />
        )}
        {busy
          ? sw
            ? 'Inahifadhi…'
            : 'Saving…'
          : imageUrl
            ? sw
              ? 'Badili picha'
              : 'Change photo'
            : sw
              ? 'Weka picha'
              : 'Add photo'}
      </button>
    </section>
  );
}
