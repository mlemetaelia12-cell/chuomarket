'use client';

import Image from 'next/image';
import { useState, type FormEvent } from 'react';
import {
  GraduationCap,
  ImagePlus,
  LoaderCircle,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { universities } from '@/data/universities';

type ListingDraft = {
  id?: string;
  title: string;
  description: string;
  category: 'books' | 'electronics' | 'clothes' | 'utensils' | 'other';
  condition: 'new' | 'like_new' | 'used' | 'refurbished';
  priceTsh: number;
  meetingPlace: string;
  images: string[];
};

type ListingImageUpload = {
  fileUrl?: string;
  error?: string;
};

const categories = ['books', 'electronics', 'clothes', 'utensils', 'other'] as const;

const conditions = ['new', 'like_new', 'used', 'refurbished'] as const;

// Campus-facing category names shown in the sell flow. The values stay the
// canonical marketplace categories required by the listing API.
const categoryLabels: Record<(typeof categories)[number], string> = {
  books: 'Books & Notes',
  electronics: 'Electronics',
  clothes: 'Fashion & Shoes',
  utensils: 'Hostel & Utensils',
  other: 'Other',
};

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 180 * 1024;

// Priority campuses first (per the sell flow brief), then every other
// university from the canonical data file.
const priorityCampusAcronyms = ['UDSM', 'UDOM', 'IAA', 'SUA', 'SAUT', 'MUST', 'MWECAU'] as const;

const priorityCampuses = priorityCampusAcronyms
  .map((acronym) => universities.find((item) => item.acronym === acronym))
  .filter((item): item is (typeof universities)[number] => item !== undefined);

const otherCampuses = universities.filter(
  (item) =>
    !priorityCampusAcronyms.includes(item.acronym as (typeof priorityCampusAcronyms)[number]),
);

const campusOptions = [...priorityCampuses, ...otherCampuses];

const meetupSpots = ['Main Cafeteria', 'Campus Library', 'Hostel Gate', 'Admin Block'] as const;

async function compressImage(file: File, maxBytes: number = MAX_PHOTO_BYTES): Promise<Blob> {
  let bitmap: ImageBitmap;

  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('image_processing_failed');
  }

  try {
    const contextCanvas = document.createElement('canvas');
    const context = contextCanvas.getContext('2d');

    if (!context) {
      throw new Error('image_processing_failed');
    }

    // Try a few sensible maximum dimensions before rejecting the photo.
    // This also handles tall portrait photos whose height was previously
    // left unbounded by a width-only resize.
    for (const maxDimension of [1080, 960, 840, 720]) {
      const scale = Math.min(1, maxDimension / bitmap.width, maxDimension / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      contextCanvas.width = width;
      contextCanvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);

      for (const quality of [0.82, 0.68, 0.54, 0.42, 0.32]) {
        const blob = await new Promise<Blob | null>((resolve) => {
          contextCanvas.toBlob(resolve, 'image/webp', quality);
        });

        if (blob && blob.size > 0 && blob.size <= maxBytes) {
          return blob;
        }
      }
    }

    throw new Error('image_too_large');
  } finally {
    bitmap.close();
  }
}

type PriceSuggestion = {
  min: number;
  max: number;
};

function formatShortTsh(value: number): string {
  if (value >= 1000) {
    const thousands = Math.round(value / 1000);
    return `${thousands}k`;
  }
  return String(value);
}

type Props = {
  initial?: ListingDraft;
};

export function ListingEditor({ initial }: Props) {
  const t = useTranslations('Listings');
  const locale = useLocale();
  const router = useRouter();
  const isSwahili = locale === 'sw';

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<ListingDraft['category']>(initial?.category ?? 'other');
  const [condition, setCondition] = useState<ListingDraft['condition']>(
    initial?.condition ?? 'used',
  );
  const [price, setPrice] = useState(String(initial?.priceTsh ?? ''));
  const [meetingPlace, setMeetingPlace] = useState(initial?.meetingPlace ?? '');
  const [universityId, setUniversityId] = useState('');
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiBusy, setAiBusy] = useState<
    'generate_listing' | 'improve_title' | 'improve_description' | null
  >(null);
  const [aiNotice, setAiNotice] = useState('');
  const [priceSuggestion, setPriceSuggestion] = useState<PriceSuggestion | null>(null);

  const inputClass =
    'w-full rounded-2xl border border-divider bg-slate-50 px-4 py-3.5 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-700 focus:bg-white focus:ring-4 focus:ring-brand-700/10';

  const labelClass = 'mb-2 block text-sm font-bold text-ink';

  const previewPrice = price && Number(price) > 0 ? Number(price).toLocaleString() : '—';

  async function runAiAssist(action: 'generate_listing' | 'improve_title' | 'improve_description') {
    if (busy || aiBusy) return;
    setBusy(true);
    setAiBusy(action);
    setAiNotice('');
    setError('');

    try {
      const response = await fetch('/api/intelligence/product-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          title,
          description,
          category,
          condition,
          priceTsh: price && Number.isFinite(Number(price)) ? Number(price) : null,
          locale: locale === 'sw' ? 'sw' : 'en',
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        title?: string;
        description?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error ?? 'ai_error');
      }

      if ((action === 'generate_listing' || action === 'improve_title') && result.title) {
        setTitle(result.title);
      }
      if (
        (action === 'generate_listing' || action === 'improve_description') &&
        result.description
      ) {
        setDescription(result.description);
      }
      setAiNotice(t('aiApplied'));
    } catch (assistError) {
      const code = assistError instanceof Error ? assistError.message : 'ai_error';
      if (code === 'ai_not_configured') {
        setAiNotice(t('aiNotConfigured'));
      } else if (code === 'rate_limited' || code === 'ai_rate_limited') {
        setAiNotice(t('aiRateLimited'));
      } else if (code === 'unauthorized' || code === 'terms_required') {
        setAiNotice(t('aiLoginRequired'));
      } else {
        setAiNotice(t('aiError'));
      }
    } finally {
      setBusy(false);
      setAiBusy(null);
    }
  }

  async function autoFillWithAi() {
    if (busy || aiBusy) return;

    // The product-assistant endpoint requires at least a title (or a
    // description) to work from, so guide the seller instead of sending an
    // empty request.
    if (title.trim().length < 3) {
      setAiNotice(
        isSwahili
          ? 'Andika jina fupi la bidhaa kwanza, kisha ubofye Auto-Fill na AI.'
          : 'Type a short item title first, then run Auto-Fill with AI.',
      );
      return;
    }

    setBusy(true);
    setAiBusy('generate_listing');
    setAiNotice('');
    setError('');

    try {
      const response = await fetch('/api/intelligence/product-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_listing',
          title,
          description,
          category,
          condition,
          priceTsh: price && Number.isFinite(Number(price)) ? Number(price) : null,
          locale: isSwahili ? 'sw' : 'en',
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        title?: string;
        description?: string;
        category?: string | null;
        minPriceTsh?: number | null;
        maxPriceTsh?: number | null;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error ?? 'ai_error');
      }

      // Only apply what the assistant actually returned — never invent data.
      if (result.title) {
        setTitle(result.title);
      }
      if (result.description) {
        setDescription(result.description);
      }
      if (result.category && (categories as readonly string[]).includes(result.category)) {
        setCategory(result.category as ListingDraft['category']);
      }
      if (
        typeof result.minPriceTsh === 'number' &&
        result.minPriceTsh > 0 &&
        typeof result.maxPriceTsh === 'number' &&
        result.maxPriceTsh >= result.minPriceTsh
      ) {
        setPrice(String(result.minPriceTsh));
        setPriceSuggestion({ min: result.minPriceTsh, max: result.maxPriceTsh });
      }

      setAiNotice(t('aiApplied'));
    } catch (assistError) {
      const code = assistError instanceof Error ? assistError.message : 'ai_error';
      if (code === 'ai_not_configured') {
        setAiNotice(
          isSwahili
            ? 'Auto-Fill ya AI bado haipatikani kwenye mazingira haya. Hakuna kilichobadilishwa — jaza maelezo wewe mwenyewe kisha ujaribu tena baadaye.'
            : 'AI auto-fill is not available in this environment yet. Nothing was changed — fill the details in yourself and try again later.',
        );
      } else if (code === 'rate_limited' || code === 'ai_rate_limited') {
        setAiNotice(t('aiRateLimited'));
      } else if (code === 'unauthorized' || code === 'terms_required') {
        setAiNotice(t('aiLoginRequired'));
      } else {
        setAiNotice(t('aiError'));
      }
    } finally {
      setBusy(false);
      setAiBusy(null);
    }
  }

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }

    if (images.length + files.length > MAX_PHOTOS) {
      setError(isSwahili ? 'Unaweza kuongeza hadi picha 5.' : 'You can add up to 5 photos.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const uploaded: string[] = [];

      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) {
          throw new Error('unsupported_image_type');
        }

        const blob = await compressImage(file, MAX_PHOTO_BYTES);

        // Upload through ChuoBasket's same-origin API. The server writes to
        // R2, so the browser never needs a cross-origin PUT or R2 CORS access.
        const formData = new FormData();
        formData.append('file', blob, 'listing.webp');

        let uploadResponse: Response;

        try {
          uploadResponse = await fetch('/api/uploads/listing-image', {
            method: 'POST',
            body: formData,
          });
        } catch (uploadError) {
          console.error('LISTING_IMAGE_API_NETWORK_ERROR:', uploadError);
          throw new Error('UPLOAD_API_UNREACHABLE');
        }

        const result = (await uploadResponse.json().catch(() => ({}))) as ListingImageUpload;

        if (!uploadResponse.ok) {
          throw new Error(
            `UPLOAD_FAILED: HTTP ${uploadResponse.status}: ${result.error ?? 'unknown_upload_error'}`,
          );
        }

        if (!result.fileUrl) {
          throw new Error('UPLOAD_RESPONSE_MISSING_URL');
        }

        uploaded.push(result.fileUrl);
      }

      setImages((current) => [...current, ...uploaded]);
    } catch (uploadError) {
      const code = uploadError instanceof Error ? uploadError.message : 'unknown_upload_error';
      console.error('LISTING IMAGE UPLOAD FAILED:', code, uploadError);

      if (code === 'image_too_large') {
        setError(
          locale === 'sw'
            ? 'Picha bado ni kubwa baada ya kubanwa. Jaribu picha nyingine yenye mwonekano wa chini kidogo.'
            : 'This photo is still too large after compression. Try another photo with a slightly lower resolution.',
        );
      } else if (code === 'unsupported_image_type') {
        setError(
          locale === 'sw'
            ? 'Faili hili si picha inayoungwa mkono. Chagua JPG, PNG au WebP.'
            : 'This file type is not supported. Choose a JPG, PNG or WebP image.',
        );
      } else if (code === 'image_processing_failed') {
        setError(
          locale === 'sw'
            ? 'Simu au browser haikuweza kuchakata picha hii. Jaribu picha nyingine.'
            : 'Your browser could not process this photo. Try another image.',
        );
      } else if (code === 'UPLOAD_API_UNREACHABLE') {
        setError(
          locale === 'sw'
            ? 'Imeshindikana kufikia huduma ya kupakia picha ya ChuoBasket. Hakikisha mtandao upo kisha ujaribu tena.'
            : 'ChuoBasket could not reach its image upload service. Check your connection and try again.',
        );
      } else if (code === 'UPLOAD_RESPONSE_MISSING_URL') {
        setError(
          locale === 'sw'
            ? 'Server imepokea picha lakini haikurudisha anwani yake. Tafadhali jaribu tena.'
            : 'The server received the photo but did not return its URL. Please retry.',
        );
      } else if (code.startsWith('UPLOAD_FAILED: HTTP 401')) {
        setError(
          locale === 'sw'
            ? 'Kikao chako kimeisha. Ingia tena kisha ujaribu kupakia picha.'
            : 'Your session has expired. Sign in again and retry the upload.',
        );
      } else if (code.startsWith('UPLOAD_FAILED: HTTP 429')) {
        setError(
          locale === 'sw'
            ? 'Umefikia kikomo cha kupakia picha kwa sasa. Subiri kidogo kisha ujaribu tena.'
            : 'You have reached the image upload rate limit. Wait a little and retry.',
        );
      } else if (code.startsWith('UPLOAD_FAILED: HTTP 503')) {
        setError(
          locale === 'sw'
            ? 'Hifadhi ya picha haijasanidiwa ipasavyo kwenye Preview. Tafadhali mjulishe msimamizi.'
            : 'Image storage is not configured correctly in Preview. Please contact the administrator.',
        );
      } else if (code.startsWith('UPLOAD_FAILED: HTTP 502')) {
        setError(
          locale === 'sw'
            ? 'Server imeshindwa kuhifadhi picha kwenye R2. Sasa tunaweza kutambua hitilafu ya upande wa server; jaribu tena baada ya muda mfupi.'
            : 'The server could not save the photo to R2. The storage error is now being captured server-side; please retry shortly.',
        );
      } else if (code.startsWith('UPLOAD_FAILED: HTTP 400')) {
        setError(
          locale === 'sw'
            ? 'Picha hii haikukubalika. Jaribu picha nyingine ya JPG au PNG.'
            : 'This photo was rejected. Try another JPG or PNG image.',
        );
      } else if (code.startsWith('UPLOAD_FAILED: HTTP')) {
        setError(
          locale === 'sw'
            ? `Upakiaji wa picha umeshindwa (${code.match(/HTTP [0-9]+/)?.[0] ?? 'hitilafu'}). Jaribu tena.`
            : `The image upload failed (${code.match(/HTTP [0-9]+/)?.[0] ?? 'server error'}). Please retry.`,
        );
      } else {
        setError(t('uploadError'));
      }
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy || aiBusy) {
      return;
    }

    setBusy(true);
    setError('');

    try {
      const response = await fetch(initial?.id ? `/api/listings/${initial.id}` : '/api/listings', {
        method: initial?.id ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          description,
          category,
          condition,
          priceTsh: Number(price),
          meetingPlace,
          images,
          universityId: universityId || undefined,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error('LISTING SAVE FAILED:', {
          status: response.status,
          result,
        });

        throw new Error(result.error ?? 'save_failed');
      }

      router.push('/mine');
      router.refresh();
    } catch (saveError) {
      console.error('LISTING SAVE ERROR:', saveError);
      setError(t('saveError'));
    } finally {
      setBusy(false);
    }
  }

  function removeImage(url: string) {
    setImages((current) => current.filter((item) => item !== url));
  }

  return (
    <main className="min-h-screen bg-canvas px-4 pb-36 pt-6 text-ink sm:px-6 sm:pt-9 md:pb-28">
      <div className="mx-auto max-w-6xl space-y-7">
        {/* Header */}
        <header className="relative isolate overflow-hidden rounded-[30px] bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-6 text-white shadow-cinematic sm:p-9">
          <div className="pointer-events-none absolute -right-20 -top-24 -z-10 size-72 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-64 rounded-full bg-brand-300/10 blur-3xl" />

          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-200 backdrop-blur">
                <Sparkles className="size-3.5" />
                {t('draftLabel')}
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
                {initial?.id ? t('editTitle') : t('createTitle')}
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
                {t('draftDescription')}
              </p>
            </div>

            <div className="hidden size-20 items-center justify-center rounded-[26px] border border-white/15 bg-white/10 text-brand-200 shadow-lg backdrop-blur sm:flex">
              <Package className="size-10" strokeWidth={1.5} />
            </div>
          </div>

          <div className="relative mt-7 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
            <span className="flex items-center gap-2 text-xs font-semibold text-white/70">
              <span className="flex size-6 items-center justify-center rounded-full bg-brand-300 text-xs font-black text-brand-950">
                1
              </span>
              {t('images')}
            </span>

            <span className="h-px w-7 bg-white/20" />

            <span className="flex items-center gap-2 text-xs font-semibold text-white/70">
              <span className="flex size-6 items-center justify-center rounded-full bg-white/10 text-xs font-black text-white">
                2
              </span>
              {t('title')}
            </span>

            <span className="h-px w-7 bg-white/20" />

            <span className="flex items-center gap-2 text-xs font-semibold text-white/70">
              <span className="flex size-6 items-center justify-center rounded-full bg-white/10 text-xs font-black text-white">
                3
              </span>
              {isSwahili ? 'Tangaza bure' : 'Publish free'}
            </span>
          </div>
        </header>

        {/* Editor and live preview */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main form */}
          <form
            className="min-w-0 space-y-6 rounded-[28px] border border-divider bg-white p-5 shadow-card sm:p-7"
            onSubmit={submit}
          >
            {/* Basic information */}
            <section className="space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">
                  CHUOBASKET™
                </p>
                <h2 className="mt-2 text-xl font-extrabold text-ink">
                  {initial?.id ? t('editTitle') : t('createTitle')}
                </h2>
              </div>

              {/* Prominent AI auto-fill trigger */}
              <div className="rounded-2xl border border-brand-200 bg-brand-100/70 p-3 sm:p-4">
                <button
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={busy || aiBusy !== null}
                  onClick={() => void autoFillWithAi()}
                  type="button"
                >
                  {aiBusy === 'generate_listing' ? (
                    <LoaderCircle className="size-5 animate-spin" />
                  ) : null}
                  {aiBusy === 'generate_listing'
                    ? t('aiWorking')
                    : isSwahili
                      ? '✨ Jaza kwa AI'
                      : '✨ Auto-Fill with AI'}
                </button>
                <p className="mt-2.5 text-center text-xs leading-5 text-brand-900/80">
                  {isSwahili
                    ? 'Inatumia jina na maelezo uliyoandika kuandaa jina la bidhaa, aina na bei ya haki ya TSh. Kagua kabla ya kutangaza.'
                    : 'Uses the title and details you typed to draft the item title, category and a fair campus price range in TSh. Review everything before publishing.'}
                </p>
                {aiNotice ? (
                  <p
                    aria-live="polite"
                    className="mt-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-brand-900"
                  >
                    {aiNotice}
                  </p>
                ) : null}
              </div>

              <div>
                <label className={labelClass} htmlFor="listing-title">
                  {t('title')}
                </label>

                <input
                  autoComplete="off"
                  className={inputClass}
                  id="listing-title"
                  maxLength={140}
                  minLength={3}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t('title')}
                  required
                  value={title}
                />

                <p className="mt-2 text-right text-xs text-ink-subtle">{title.length}/140</p>
              </div>

              {/* Price and category */}
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="listing-price">
                    {t('price')}
                  </label>

                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      TSh
                    </span>

                    <input
                      className={`${inputClass} pl-14 font-bold`}
                      id="listing-price"
                      inputMode="numeric"
                      min="1"
                      onChange={(event) => setPrice(event.target.value)}
                      placeholder="0"
                      required
                      step="1"
                      type="number"
                      value={price}
                    />
                  </div>

                  {priceSuggestion ? (
                    <p className="mt-2 text-xs font-bold text-brand-700">
                      {isSwahili ? 'Inapendekezwa' : 'Suggested'}: TSh{' '}
                      {formatShortTsh(priceSuggestion.min)}–{formatShortTsh(priceSuggestion.max)}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass} htmlFor="listing-category">
                    {t('category')}
                  </label>

                  <select
                    className={inputClass}
                    id="listing-category"
                    onChange={(event) =>
                      setCategory(event.target.value as ListingDraft['category'])
                    }
                    value={category}
                  >
                    {categories.map((key) => (
                      <option key={key} value={key}>
                        {categoryLabels[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="listing-condition">
                  {t('condition')}
                </label>
                <select
                  className={inputClass}
                  id="listing-condition"
                  onChange={(event) =>
                    setCondition(event.target.value as ListingDraft['condition'])
                  }
                  value={condition}
                >
                  {conditions.map((key) => (
                    <option key={key} value={key}>
                      {t(`conditions.${key}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor="listing-description">
                  {t('description')}
                </label>

                <textarea
                  className={`${inputClass} min-h-40 resize-y leading-7`}
                  id="listing-description"
                  maxLength={5000}
                  minLength={5}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t('description')}
                  required
                  value={description}
                />

                <p className="mt-2 text-right text-xs text-ink-subtle">{description.length}/5000</p>
              </div>

              <section className="rounded-2xl border border-brand-200 bg-brand-100/60 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
                    <Sparkles className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-brand-900">{t('aiEngineTitle')}</h3>
                    <p className="mt-1 text-xs leading-5 text-brand-900/75">
                      {t('aiEngineDescription')}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <button
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand-700 px-3 py-2 text-[11px] font-extrabold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={busy}
                    onClick={() => void runAiAssist('generate_listing')}
                    type="button"
                  >
                    {aiBusy === 'generate_listing' ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    {aiBusy === 'generate_listing' ? t('aiWorking') : t('aiGenerate')}
                  </button>
                  <button
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-3 py-2 text-[11px] font-extrabold text-brand-900 transition hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={busy}
                    onClick={() => void runAiAssist('improve_title')}
                    type="button"
                  >
                    {aiBusy === 'improve_title' ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    {aiBusy === 'improve_title' ? t('aiWorking') : t('aiImproveTitle')}
                  </button>
                  <button
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-3 py-2 text-[11px] font-extrabold text-brand-900 transition hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={busy}
                    onClick={() => void runAiAssist('improve_description')}
                    type="button"
                  >
                    {aiBusy === 'improve_description' ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    {aiBusy === 'improve_description' ? t('aiWorking') : t('aiImproveDescription')}
                  </button>
                </div>
                {aiNotice ? (
                  <p aria-live="polite" className="mt-3 text-xs font-semibold text-brand-900">
                    {aiNotice}
                  </p>
                ) : null}
              </section>
            </section>

            {/* Campus and safe meetup spot */}
            <section className="border-t border-divider pt-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                  <GraduationCap className="size-5" />
                </span>

                <div>
                  <h3 className="text-sm font-extrabold text-ink">
                    {isSwahili ? 'Chuo na mahali pa kukutana' : 'Campus & meetup spot'}
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    {isSwahili
                      ? 'Chagua chuo chako na mahali salama pa kukutana na mnunuulizi.'
                      : 'Pick your campus and a safe, public place to meet buyers.'}
                  </p>
                </div>
              </div>

              <div className="grid gap-5">
                <div>
                  <label className={labelClass} htmlFor="listing-campus">
                    {isSwahili ? 'Chuo' : 'Campus'}
                  </label>
                  <select
                    className={inputClass}
                    id="listing-campus"
                    onChange={(event) => setUniversityId(event.target.value)}
                    value={universityId}
                  >
                    <option value="">
                      {isSwahili ? 'Chagua chuo chako' : 'Select your campus'}
                    </option>
                    {campusOptions.map((campus) => (
                      <option key={campus.id} value={campus.id}>
                        {campus.acronym} — {campus.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className={labelClass}>
                    {isSwahili ? 'Mahali salama pa kukutana' : 'Safe meetup spot'}
                  </span>

                  <div className="flex flex-wrap gap-2">
                    {meetupSpots.map((spot) => {
                      const isSelected = meetingPlace === spot;
                      return (
                        <button
                          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                            isSelected
                              ? 'border-brand-700 bg-brand-700 text-white'
                              : 'border-divider bg-slate-50 text-ink hover:border-brand-700 hover:bg-brand-100 hover:text-brand-900'
                          }`}
                          disabled={busy}
                          key={spot}
                          onClick={() => setMeetingPlace(spot)}
                          type="button"
                        >
                          <ShieldCheck
                            className={`size-3.5 ${isSelected ? 'text-white' : 'text-brand-700'}`}
                          />
                          {spot}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-2 text-xs text-ink-muted">
                    {isSwahili
                      ? 'Ukitaka mahali pengine, andika hapa chini.'
                      : 'Prefer another spot? Type it below.'}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <label className={labelClass} htmlFor="listing-meeting-place">
                  {t('meetingPlace')}
                </label>

                <input
                  className={inputClass}
                  id="listing-meeting-place"
                  maxLength={180}
                  minLength={2}
                  onChange={(event) => setMeetingPlace(event.target.value)}
                  placeholder={t('meetingPlace')}
                  required
                  value={meetingPlace}
                />
              </div>
            </section>

            {/* Image uploader */}
            <section className="border-t border-divider pt-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-ink">{t('images')}</h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    {isSwahili
                      ? 'Hadi picha 5. Kila picha hapunguzwa, hubadilishwa kuwa WebP na kubanwa chini ya 180KB.'
                      : 'Up to 5 photos. Each photo is resized, converted to WebP and compressed below 180KB.'}
                  </p>
                </div>

                <span className="rounded-full bg-brand-100 px-3 py-1.5 text-xs font-bold text-brand-700">
                  {images.length}/{MAX_PHOTOS}
                </span>
              </div>

              <label
                className={`group flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-[24px] border-2 border-dashed p-6 text-center transition ${
                  busy || images.length >= MAX_PHOTOS
                    ? 'cursor-not-allowed border-divider bg-slate-50 opacity-60'
                    : 'border-brand-700/30 bg-brand-100/50 hover:border-brand-700 hover:bg-brand-100'
                }`}
                htmlFor="listing-images"
              >
                <span className="flex size-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-sm transition group-hover:scale-105">
                  {busy ? (
                    <LoaderCircle className="size-7 animate-spin" />
                  ) : (
                    <UploadCloud className="size-7" />
                  )}
                </span>

                <span className="mt-4 text-sm font-extrabold text-ink">
                  {busy ? t('saving') : t('images')}
                </span>

                <span className="mt-1 text-xs text-ink-muted">
                  {isSwahili ? 'JPG, PNG au WebP' : 'JPG, PNG or WebP'}
                </span>
              </label>

              <input
                accept="image/*"
                className="sr-only"
                disabled={busy || images.length >= MAX_PHOTOS}
                id="listing-images"
                multiple
                onChange={(event) => {
                  void addFiles(event.currentTarget.files);
                  event.currentTarget.value = '';
                }}
                type="file"
              />

              {images.length > 0 && (
                <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {images.map((url, index) => (
                    <div
                      className="group relative aspect-square overflow-hidden rounded-2xl border border-divider bg-slate-100"
                      key={url}
                    >
                      <Image
                        alt={`${t('imagePreview')} ${index + 1}`}
                        className="object-cover transition duration-300 group-hover:scale-105"
                        fill
                        sizes="(max-width: 640px) 30vw, 180px"
                        src={url}
                        unoptimized
                      />

                      <span className="absolute left-2 top-2 rounded-lg bg-ink/80 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">
                        {index + 1}/{MAX_PHOTOS}
                      </span>

                      <button
                        aria-label={t('removeImage')}
                        className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg transition hover:scale-105 hover:bg-rose-600 disabled:opacity-50"
                        disabled={busy}
                        onClick={() => removeImage(url)}
                        type="button"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Error message */}
            {error && (
              <div
                aria-live="polite"
                className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium leading-6 text-rose-700"
                role="alert"
              >
                {error}
              </div>
            )}

            {/* Publish CTA */}
            <div className="border-t border-divider pt-6">
              <button
                className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-6 py-4 text-sm font-extrabold text-white shadow-lg shadow-brand-700/25 transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={busy}
                type="submit"
              >
                {busy ? (
                  <>
                    <LoaderCircle className="size-5 animate-spin" />
                    {t('saving')}
                  </>
                ) : (
                  <>
                    <Sparkles className="size-5" />
                    {isSwahili ? 'Tangaza Bure' : 'Publish Listing Free'}
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs leading-5 text-ink-muted">
                {isSwahili
                  ? 'Hufanywa rasimu kwanza — tangaza bure kutoka kwenye Orodha Zangu.'
                  : 'Your listing is saved as a draft first — publish it for free from My Listings.'}
              </p>
            </div>
          </form>

          {/* Live preview sidebar */}
          <aside className="space-y-5 lg:sticky lg:top-24">
            <section className="overflow-hidden rounded-[28px] border border-divider bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-divider px-5 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
                    CHUOBASKET™
                  </p>
                  <h2 className="mt-1 text-sm font-extrabold text-ink">{t('imagePreview')}</h2>
                </div>

                <span className="rounded-full bg-brand-100 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-brand-800">
                  Preview
                </span>
              </div>

              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                {images[0] ? (
                  <Image
                    alt={title || t('imagePreview')}
                    className="object-contain"
                    fill
                    sizes="(max-width: 1024px) 100vw, 340px"
                    src={images[0]}
                    unoptimized
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 text-white">
                    <ImagePlus className="size-12 text-brand-300/80" />
                    <p className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-white/60">
                      CHUOBASKET™
                    </p>
                  </div>
                )}

                {images.length > 1 && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-ink/85 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                    +{images.length - 1}
                  </span>
                )}
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <p className="text-xs font-semibold text-ink-subtle">
                    {categoryLabels[category]}
                  </p>

                  <h3 className="mt-2 break-words text-lg font-extrabold leading-snug text-ink">
                    {title || t('title')}
                  </h3>

                  <p className="mt-3 text-2xl font-black tracking-tight text-brand-700">
                    <span className="mr-1 text-sm font-bold text-ink-subtle">TSh</span>
                    {previewPrice}
                  </p>
                </div>

                <div className="h-px bg-divider" />

                <div className="flex items-start gap-2 text-sm text-ink-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-700" />
                  <span className="break-words">{meetingPlace || t('meetingPlace')}</span>
                </div>

                <p className="line-clamp-4 whitespace-pre-wrap break-words text-sm leading-6 text-ink-muted">
                  {description || t('description')}
                </p>
              </div>
            </section>

            <section className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-5 text-white shadow-cinematic">
              <div className="pointer-events-none absolute -right-12 -top-12 -z-10 size-36 rounded-full bg-brand-500/30 blur-3xl" />

              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-300 text-brand-950">
                  <Package className="size-5" />
                </span>

                <div>
                  <p className="text-sm font-extrabold">CHUOBASKET™</p>
                  <p className="mt-1 text-xs text-white/60">{t('draftLabel')}</p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-white/75">{t('draftDescription')}</p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
