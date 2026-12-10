'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { authClient } from '@/lib/auth-client';
import { useRouter } from '@/i18n/navigation';

export function DeleteAccountForm() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function deleteAccount() {
    if (confirmation.trim() !== 'DELETE') {
      setError(t('deleteAccountConfirmationError'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const result = password.trim()
        ? await authClient.deleteUser({ password })
        : await authClient.deleteUser();

      if (result.error) {
        setError(t('deleteAccountError'));
        return;
      }

      router.replace('/account-deleted');
      router.refresh();
    } catch {
      setError(t('deleteAccountError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-rose-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <label className="text-xs font-extrabold text-slate-800" htmlFor="delete-account-password">
          {t('deleteAccountPasswordLabel')}
        </label>
        <input
          autoComplete="current-password"
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
          id="delete-account-password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t('deleteAccountPasswordPlaceholder')}
          type="password"
          value={password}
        />
        <p className="mt-2 text-[11px] leading-5 text-slate-500">{t('deleteAccountPasswordHint')}</p>
      </div>

      <div>
        <label className="text-xs font-extrabold text-slate-800" htmlFor="delete-account-confirmation">
          {t('deleteAccountConfirmationLabel')}
        </label>
        <input
          autoComplete="off"
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
          id="delete-account-confirmation"
          onChange={(event) => setConfirmation(event.target.value)}
          placeholder="DELETE"
          value={confirmation}
        />
      </div>

      {error && (
        <p aria-live="polite" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800" role="alert">
          {error}
        </p>
      )}

      <button
        className="min-h-11 w-full rounded-xl bg-rose-700 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={submitting || confirmation.trim() !== 'DELETE'}
        onClick={() => void deleteAccount()}
        type="button"
      >
        {submitting ? t('deleteAccountWorking') : t('deleteAccountButton')}
      </button>
    </section>
  );
}
