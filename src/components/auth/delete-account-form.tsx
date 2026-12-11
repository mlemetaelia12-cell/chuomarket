'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, X } from 'lucide-react';

import { authClient } from '@/lib/auth-client';
import { useRouter } from '@/i18n/navigation';

type DeletionMethod = 'loading' | 'password' | 'google' | 'unsupported';

export function DeleteAccountForm() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const router = useRouter();
  const searchParams = useSearchParams();
  const googleReauth = searchParams.get('googleReauth') === '1';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [method, setMethod] = useState<DeletionMethod>('loading');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;

    fetch('/api/account/deletion-method', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not inspect account login method.');
        return response.json() as Promise<{ method?: DeletionMethod }>;
      })
      .then((data) => {
        if (active) setMethod(data.method ?? 'unsupported');
      })
      .catch(() => {
        if (active) setMethod('unsupported');
      });

    return () => {
      active = false;
    };
  }, []);

  async function deleteAccount() {
    if (confirmation.trim() !== 'DELETE') {
      setError(sw ? 'Andika DELETE ili kuthibitisha kufuta akaunti.' : 'Type DELETE to confirm account deletion.');
      return;
    }

    if (method === 'loading' || method === 'unsupported') {
      setError(sw ? 'Imeshindikana kuthibitisha njia ya kuingia. Jaribu tena.' : 'Could not verify your sign-in method. Please try again.');
      return;
    }

    if (method === 'password' && !password.trim()) {
      setError(sw ? 'Weka nenosiri lako ili kuendelea.' : 'Enter your password to continue.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      if (method === 'google' && !googleReauth) {
        const callbackUrl = new URL(window.location.href);
        callbackUrl.searchParams.set('googleReauth', '1');
        const result = await authClient.signIn.social({
          provider: 'google',
          callbackURL: callbackUrl.toString(),
        });

        if (result.error) {
          setError(sw ? 'Imeshindikana kuthibitisha kupitia Google. Jaribu tena.' : 'Google verification could not be started. Please try again.');
          setSubmitting(false);
        }
        return;
      }

      const result = method === 'password'
        ? await authClient.deleteUser({ password })
        : await authClient.deleteUser();

      if (result.error) {
        setError(sw ? 'Imeshindikana kufuta akaunti. Hakiki uthibitisho kisha ujaribu tena.' : 'Account deletion failed. Please verify your identity and try again.');
        return;
      }

      router.replace('/account-deleted');
      router.refresh();
    } catch {
      setError(sw ? 'Imeshindikana kufuta akaunti. Jaribu tena.' : 'Could not delete the account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function closeConfirmation() {
    if (submitting) return;
    setConfirmOpen(false);
    setError('');
  }

  const methodReady = method !== 'loading' && method !== 'unsupported';
  const canSubmit = methodReady
    && confirmation.trim() === 'DELETE'
    && (method !== 'password' || Boolean(password.trim()));

  return (
    <>
      <button
        className="flex min-h-10 w-full items-center justify-between rounded-xl border border-rose-200 bg-white px-3 text-left text-xs font-extrabold text-rose-700 shadow-sm transition hover:bg-rose-50 sm:min-h-12 sm:rounded-2xl sm:px-4 sm:text-sm"
        onClick={() => setConfirmOpen(true)}
        type="button"
      >
        <span>{sw ? 'Endelea kufuta akaunti' : 'Continue to delete account'}</span>
        <span aria-hidden="true" className="text-lg">›</span>
      </button>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={(event) => { if (event.target === event.currentTarget) closeConfirmation(); }}
        >
          <section
            aria-labelledby="delete-confirm-title"
            aria-modal="true"
            className="max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90dvh] sm:rounded-[28px] sm:p-6"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 sm:size-11 sm:rounded-2xl"><AlertTriangle className="size-5" /></span>
              <button aria-label={sw ? 'Funga' : 'Close'} className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200" disabled={submitting} onClick={closeConfirmation} type="button"><X className="size-4" /></button>
            </div>
            <h2 className="mt-3 text-lg font-black tracking-tight text-slate-950 sm:mt-4 sm:text-xl" id="delete-confirm-title">{sw ? 'Thibitisha kufuta akaunti' : 'Confirm account deletion'}</h2>
            <p className="mt-1.5 text-xs leading-5 text-slate-500 sm:mt-2 sm:text-sm sm:leading-6">
              {sw ? 'Hii itafuta akaunti na maudhui yanayohusishwa nayo. Hatua hii haiwezi kutenguliwa.' : 'This will delete your account and its associated content. This action cannot be undone.'}
            </p>

            <div className="mt-3 space-y-2.5 sm:mt-5 sm:space-y-3">
              {method === 'loading' && (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">{sw ? 'Inakagua njia ya kuingia…' : 'Checking your sign-in method…'}</p>
              )}

              {method === 'password' && (
                <div>
                  <label className="text-xs font-bold text-slate-700" htmlFor="delete-account-password">{sw ? 'Nenosiri la akaunti yako' : 'Your account password'}</label>
                  <input
                    autoComplete="current-password"
                    className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-[#f7f8fa] px-3 text-xs outline-none transition focus:border-[#31588a] focus:bg-white focus:ring-4 focus:ring-[#102d5b]/5 sm:mt-1.5 sm:min-h-11 sm:rounded-xl sm:text-sm"
                    id="delete-account-password"
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={sw ? 'Weka nenosiri lako' : 'Enter your password'}
                    type="password"
                    value={password}
                  />
                </div>
              )}

              {method === 'google' && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-900">
                  {googleReauth
                    ? (sw ? 'Google imethibitisha utambulisho wako. Andika DELETE kisha uthibitishe kufuta akaunti.' : 'Google has verified your identity. Type DELETE below to confirm account deletion.')
                    : (sw ? 'Akaunti hii hutumia Google. Utaombwa kuthibitisha tena kupitia Google; huhitaji kuandika password ya Google hapa.' : 'This account uses Google. You will be asked to verify again through Google; never enter your Google password here.')}
                </div>
              )}

              {method === 'unsupported' && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800">
                  {sw ? 'Hatukuweza kutambua njia ya kuingia ya akaunti hii. Kwa usalama, kufuta kumezuiwa.' : 'We could not identify this account’s sign-in method. Deletion is blocked for safety.'}
                </p>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700" htmlFor="delete-account-confirmation">
                  {sw ? 'Andika DELETE kuthibitisha' : 'Type DELETE to confirm'}
                </label>
                <input
                  autoComplete="off"
                  className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-[#f7f8fa] px-3 text-xs font-semibold tracking-wide outline-none transition focus:border-rose-400 focus:bg-white focus:ring-4 focus:ring-rose-500/5 sm:mt-1.5 sm:min-h-11 sm:rounded-xl sm:text-sm"
                  id="delete-account-confirmation"
                  onChange={(event) => setConfirmation(event.target.value)}
                  placeholder="DELETE"
                  value={confirmation}
                />
              </div>
            </div>

            {error && <p aria-live="polite" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800" role="alert">{error}</p>}

            <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5">
              <button className="min-h-10 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50 sm:min-h-11 sm:rounded-xl sm:px-4 sm:text-sm" disabled={submitting} onClick={closeConfirmation} type="button">{sw ? 'Ghairi' : 'Cancel'}</button>
              <button className="min-h-10 rounded-lg bg-[#c62845] px-3 text-xs font-extrabold text-white transition hover:bg-[#a91e38] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-11 sm:rounded-xl sm:px-4 sm:text-sm" disabled={submitting || !canSubmit} onClick={() => void deleteAccount()} type="button">
                {submitting
                  ? (sw ? 'Inathibitisha…' : 'Verifying…')
                  : method === 'google' && !googleReauth
                    ? (sw ? 'Thibitisha kwa Google' : 'Verify with Google')
                    : (sw ? 'Futa akaunti' : 'Delete account')}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
