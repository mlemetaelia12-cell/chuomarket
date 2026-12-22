'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';

export function WhatsAppProfileForm({ initialValue }: { initialValue: string }) {
  const t = useTranslations('Auth');
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const response = await fetch('/api/me/whatsapp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatsapp: value }),
      });
      if (!response.ok) throw new Error('save_failed');
      const result = (await response.json()) as { whatsapp: string };
      setValue(result.whatsapp);
      setMessage(t('whatsappSaved'));
    } catch {
      setFailed(true);
      setMessage(t('whatsappSaveError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-3" onSubmit={(event) => void submit(event)}>
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 space-y-1.5 text-[11px] font-bold text-ink-secondary">
          {t('whatsapp')}
          <input
            autoComplete="tel"
            className="min-h-10 w-full rounded-lg border border-divider bg-white px-3 text-sm font-medium text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand-600 focus:ring-2 focus:ring-brand-600/10"
            maxLength={20}
            onChange={(event) => setValue(event.target.value)}
            placeholder="+2557XXXXXXXX"
            required
            value={value}
          />
        </label>
        <button
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-brand-700 px-4 text-xs font-extrabold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={busy}
          type="submit"
        >
          {busy ? t('working') : t('saveWhatsapp')}
        </button>
      </div>
      {message && (
        <p
          aria-live="polite"
          className={`mt-2 text-[11px] font-semibold ${failed ? 'text-rose-700' : 'text-brand-700'}`}
        >
          {message}
        </p>
      )}
    </form>
  );
}
