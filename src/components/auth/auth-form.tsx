'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  PlaneTakeoff,
  Rocket,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { UniversityPicker } from '@/components/auth/university-picker';

type AuthFormProps = {
  mode: 'login' | 'signup';
};

type MotionState = 'idle' | 'launching' | 'success';

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.62 5.91c4.45-4.1 7.14-10.15 7.14-17.56Z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.86.93 7.5 2.56 10.78l7.97-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.89l-7.62-5.91c-2.12 1.43-4.84 2.28-8.28 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48Z" />
    </svg>
  );
}

export function AuthForm({ mode }: AuthFormProps) {
  const t = useTranslations('Auth');
  const locale = useLocale();
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busyKind, setBusyKind] = useState<'password' | 'google' | null>(null);
  const [motionState, setMotionState] = useState<MotionState>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  const isSignup = mode === 'signup';
  const isSwahili = locale === 'sw';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('oauth') === 'error') {
      setError(isSwahili
        ? 'Google haikuweza kuthibitisha akaunti yako. Tafadhali jaribu tena.'
        : 'Google could not verify your account. Please try again.');
    }
  }, [isSwahili]);

  function fail(message: string) {
    setError(message);
    setStatusMessage('');
    setMotionState('idle');
  }

  async function continueIntoApp() {
    // Referral and daily-login tracking are deliberately best-effort.
    if (isSignup) {
      try {
        const ref = new URLSearchParams(window.location.search).get('ref');
        if (ref) {
          const response = await fetch('/api/growth/referral', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ref }),
          });
          if (!response.ok) console.warn('Referral attribution could not be recorded.');
        }
      } catch (trackingError) {
        console.warn('Referral attribution failed:', trackingError);
      }
    }

    try {
      const response = await fetch('/api/growth/daily-login', { method: 'POST' });
      if (!response.ok) console.warn('Daily login tracking failed.');
    } catch (trackingError) {
      console.warn('Daily login tracking failed:', trackingError);
    }

    let destination: '/mine' | '/choose-university' = '/mine';
    try {
      const response = await fetch('/api/profile/university', { cache: 'no-store' });
      const profile = response.ok
        ? (await response.json()) as { universityId?: string | null }
        : null;
      if (profile && !profile.universityId) destination = '/choose-university';
    } catch {
      // The UniversityGate remains a backstop if the profile request fails.
    }

    window.setTimeout(() => {
      router.replace(destination);
      router.refresh();
    }, 520);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setError('');
    setStatusMessage('');

    const submittedUsername = username.trim();
    const normalizedUsername = submittedUsername.toLowerCase();

    if (!/^[a-z0-9_.]{3,32}$/i.test(submittedUsername)) {
      fail(t('invalidUsername'));
      return;
    }

    if (!password || (isSignup && password.length < 6)) {
      fail(isSignup
        ? t('shortPassword')
        : (isSwahili ? 'Weka nenosiri lako.' : 'Enter your password.'));
      return;
    }

    if (isSignup && !universityId) {
      fail(isSwahili
        ? 'Chagua chuo chako kabla ya kuendelea.'
        : 'Please select your university.');
      return;
    }

    if (isSignup && password !== confirmPassword) {
      fail(t('passwordMismatch'));
      return;
    }

    if (isSignup && !acceptedTerms) {
      fail(isSwahili
        ? 'Kubali Masharti ya Huduma na Sera ya Faragha ili kuendelea.'
        : 'Please accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setBusy(true);
    setBusyKind('password');
    setMotionState('launching');

    let accountReady = false;

    try {
      const result = isSignup
        ? await authClient.signUp.email({
            username: submittedUsername,
            name: submittedUsername,
            email: `${normalizedUsername}@accounts.chuobasket.invalid`,
            password,
          })
        : await authClient.signIn.username({
            // Usernames are stored normalized to lowercase; normalize legacy
            // account input too so capitalization cannot cause false failures.
            username: normalizedUsername,
            password,
          });

      if (result.error) {
        fail(result.error.message ?? t('genericError'));
        return;
      }

      if (isSignup) {
        const universityResponse = await fetch('/api/profile/university', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ universityId }),
        });
        if (!universityResponse.ok) {
          fail(isSwahili
            ? 'Akaunti imetengenezwa lakini chuo hakijahifadhiwa. Ingia tena au wasiliana na msaada.'
            : 'Your account was created, but your university could not be saved. Please sign in again or contact support.');
          return;
        }

        // The Terms & Privacy agreement is captured at sign-up now that the
        // blocking splash gate is gone.
        const acceptance = await fetch('/api/legal/acceptance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ termsAccepted: true, privacyAccepted: true }),
        });
        if (!acceptance.ok) {
          fail(isSwahili
            ? 'Akaunti imetengenezwa lakini makubaliano hayakuhifadhiwa. Ingia tena au wasiliana na msaada.'
            : 'Your account was created, but the agreement could not be saved. Please sign in again or contact support.');
          return;
        }
      }

      accountReady = true;
      setMotionState('success');
      setStatusMessage(isSignup
        ? (isSwahili ? 'Akaunti yako imetengenezwa. Tunaandaa nafasi yako…' : 'Account created. Preparing your campus space…')
        : (isSwahili ? 'Umeingia kikamilifu. Tunaandaa dashibodi yako…' : 'You are signed in. Preparing your dashboard…'));

      await continueIntoApp();
    } catch (authError) {
      console.error('Authentication failed:', authError);
      fail(t('genericError'));
    } finally {
      if (!accountReady) {
        setBusy(false);
        setBusyKind(null);
        setMotionState('idle');
      }
    }
  }

  async function signInWithGoogle() {
    if (busy) return;

    setError('');
    setStatusMessage('');
    setBusy(true);
    setBusyKind('google');
    setMotionState('launching');

    let redirecting = false;

    try {
      const statusResponse = await fetch('/api/auth/google/status', { cache: 'no-store' });
      const status = statusResponse.ok
        ? (await statusResponse.json()) as { enabled?: boolean }
        : { enabled: false };

      if (!status.enabled) {
        fail(isSwahili
          ? 'Google Sign-In bado haijawezeshwa. Ongeza GOOGLE_CLIENT_ID na GOOGLE_CLIENT_SECRET kwenye Vercel kwanza.'
          : 'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel first.');
        return;
      }

      const callbackURL = `${window.location.origin}/${locale}/mine`;
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL,
        newUserCallbackURL: callbackURL,
        errorCallbackURL: `${window.location.origin}/${locale}/${mode}?oauth=error`,
      });

      if (result.error) {
        fail(result.error.message ?? (isSwahili
          ? 'Imeshindikana kuingia kupitia Google.'
          : 'Google sign-in could not be started.'));
        return;
      }

      redirecting = true;
      setMotionState('success');
      setStatusMessage(isSwahili
        ? 'Tunaelekeza kwenye Google kwa uthibitisho salama…'
        : 'Taking you to Google for secure verification…');

      // Better Auth performs the OAuth redirect in the browser.
    } catch (socialError) {
      console.error('Google sign-in failed:', socialError);
      fail(isSwahili
        ? 'Google sign-in haikufanikiwa. Jaribu tena.'
        : 'Google sign-in failed. Please try again.');
    } finally {
      if (!redirecting) {
        setBusy(false);
        setBusyKind(null);
        setMotionState('idle');
      }
    }
  }

  const inputClass =
    'min-h-[50px] w-full rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-ink outline-none transition duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-500/10';

  const labelClass = 'mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-700';

  const submitLaunching = busy && busyKind === 'password' && motionState === 'launching';
  const googleLaunching = busy && busyKind === 'google' && motionState === 'launching';

  return (
    <main className="min-h-[75vh] bg-canvas px-4 py-7 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-xl">
        {/* Small account identity strip — deliberately compact. */}
        <header className="relative isolate mb-4 overflow-hidden rounded-[22px] bg-gradient-to-r from-[#172B55] via-[#49357F] to-[#8D3C78] px-4 py-4 text-white shadow-[0_14px_40px_rgba(65,45,110,.16)] sm:px-5">
          <div className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-pink-300/20 blur-3xl" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-sm font-black tracking-tight shadow-inner">
                CB
              </span>
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-200">
                  {t('eyebrow')}
                </p>
                <p className="mt-0.5 truncate text-xs font-bold text-white/75">
                  CHUOBASKET™ · CAMPUS MARKETPLACE
                </p>
              </div>
            </div>
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/20 bg-emerald-300/10 px-2.5 py-1.5 text-[9px] font-bold text-emerald-100 sm:inline-flex">
              <ShieldCheck className="size-3.5" />
              {isSwahili ? 'Salama' : 'Secure access'}
            </span>
          </div>
        </header>

        <section className="relative overflow-visible rounded-[28px] border border-white bg-white p-4 shadow-[0_18px_65px_rgba(35,30,70,.08)] sm:p-7">
          <div className="mb-5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-100 bg-violet-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-violet-800">
              <GraduationCap className="size-3.5" />
              {isSwahili ? 'JAMII YA WANAFUNZI' : 'STUDENT COMMUNITY'}
            </div>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-[30px]">
              {isSignup ? t('signupTitle') : t('loginTitle')}
            </h1>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500 sm:text-sm">
              {isSignup
                ? (isSwahili
                  ? 'Fungua nafasi yako Chuobasket na uanze kununua, kuuza na kushiriki fursa za chuoni.'
                  : 'Create your Chuobasket space and start buying, selling and discovering campus opportunities.')
                : (isSwahili
                  ? 'Karibu tena. Ingia kwa usalama na uendelee na shughuli zako za chuoni.'
                  : 'Welcome back. Sign in securely and continue where you left off.')}
            </p>
          </div>

          {/* Google is available for new Google accounts and accounts already linked to Google. */}
          <button
            className={`auth-google-button ${googleLaunching ? 'is-launching' : ''} ${busy && busyKind === 'google' && motionState === 'success' ? 'is-success' : ''}`}
            disabled={busy}
            onClick={() => void signInWithGoogle()}
            type="button"
          >
            <span className="auth-google-leading">
              {googleLaunching
                ? (isSignup ? <Rocket className="size-5" /> : <PlaneTakeoff className="size-5" />)
                : motionState === 'success' && busyKind === 'google'
                  ? <CheckCircle2 className="size-5" />
                  : <GoogleMark />}
            </span>
            <span className="min-w-0 flex-1 text-center">
              {busy && busyKind === 'google'
                ? (isSwahili ? 'Inaunganisha Google…' : 'Connecting to Google…')
                : (isSwahili ? 'Endelea na Google' : 'Continue with Google')}
            </span>
            <ArrowRight className="size-4 shrink-0 text-slate-400" />
          </button>
          {isSignup ? (
            <p className="mt-2 text-center text-[10px] leading-4 text-slate-400">
              {isSwahili
                ? 'Kwa Google, utaombwa kuchagua chuo chako baada ya uthibitisho.'
                : 'With Google, you will choose your university after verification.'}
            </p>
          ) : (
            <p className="mt-2 text-center text-[10px] leading-4 text-slate-400">
              {isSwahili
                ? 'Google hutumika kwa akaunti zilizofunguliwa kwa Google au zilizounganishwa. Akaunti za zamani za username tumia jina la mtumiaji na nenosiri.'
                : 'Google is for accounts created with Google or already linked. Older username-only accounts should use username and password.'}
            </p>
          )}

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-100" />
            <span className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">
              {isSwahili ? 'AU ENDELEA KWA NYWILA' : 'OR CONTINUE WITH PASSWORD'}
            </span>
            <span className="h-px flex-1 bg-slate-100" />
          </div>

          <form className="space-y-4" onSubmit={submit}>
            {isSignup && (
              <div className="auth-field relative z-30">
                <label className={labelClass} htmlFor="auth-university">
                  <span className="flex size-5 items-center justify-center rounded-md bg-amber-100 text-[9px] font-black text-amber-900">01</span>
                  {isSwahili ? 'Chuo unachosoma' : 'Your university'}
                </label>
                <UniversityPicker
                  id="auth-university"
                  isSwahili={isSwahili}
                  onChange={setUniversityId}
                  value={universityId}
                />
              </div>
            )}

            <div className="auth-field">
              <label className={labelClass} htmlFor="auth-username">
                <span className="flex size-5 items-center justify-center rounded-md bg-violet-100 text-[9px] font-black text-violet-800">{isSignup ? '02' : '01'}</span>
                {t('username')}
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-violet-400" />
                <input
                  autoComplete="username"
                  autoCapitalize="none"
                  className={`${inputClass} pl-11`}
                  id="auth-username"
                  maxLength={32}
                  minLength={3}
                  onChange={(event) => setUsername(event.target.value)}
                  pattern="[A-Za-z0-9_.]{3,32}"
                  placeholder={isSwahili ? 'Andika jina la mtumiaji' : 'Enter your username'}
                  required
                  spellCheck={false}
                  value={username}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-300">ID</span>
              </div>
              {isSignup && (
                <p className="mt-1.5 text-[10px] leading-4 text-slate-400">
                  {isSwahili
                    ? 'Herufi 3–32, namba, nukta au underscore.'
                    : '3–32 characters: letters, numbers, dots or underscores.'}
                </p>
              )}
            </div>

            <div className={isSignup ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'}>
              <div className="auth-field min-w-0">
                <label className={labelClass} htmlFor="auth-password">
                  <span className="flex size-5 items-center justify-center rounded-md bg-amber-100 text-[9px] font-black text-amber-900">{isSignup ? '03' : '02'}</span>
                  {t('password')}
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-amber-500" />
                  <input
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    className={`${inputClass} pl-11 pr-11`}
                    id="auth-password"
                    minLength={isSignup ? 6 : undefined}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={isSwahili ? 'Weka nenosiri' : 'Enter password'}
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                  />
                  <button
                    aria-label={showPassword ? (isSwahili ? 'Ficha nenosiri' : 'Hide password') : (isSwahili ? 'Onyesha nenosiri' : 'Show password')}
                    className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-violet-50 hover:text-violet-700"
                    onClick={() => setShowPassword((visible) => !visible)}
                    type="button"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {isSignup && (
                  <div className="mt-2 flex items-center gap-2 text-[10px]">
                    <CheckCircle2 className={`size-3.5 ${password.length >= 6 ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span className={password.length >= 6 ? 'font-bold text-emerald-700' : 'text-slate-400'}>
                      {isSwahili ? 'Angalau herufi 6' : 'At least 6 characters'}
                    </span>
                  </div>
                )}
              </div>

              {isSignup && (
                <div className="auth-field min-w-0">
                  <label className={labelClass} htmlFor="auth-confirm-password">
                    <span className="flex size-5 items-center justify-center rounded-md bg-pink-100 text-[9px] font-black text-pink-800">04</span>
                    {t('confirmPassword')}
                  </label>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-pink-500" />
                    <input
                      autoComplete="new-password"
                      className={`${inputClass} pl-11 pr-11`}
                      id="auth-confirm-password"
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder={isSwahili ? 'Rudia nenosiri' : 'Repeat password'}
                      required
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                    />
                    <button
                      aria-label={showConfirmPassword ? (isSwahili ? 'Ficha nenosiri' : 'Hide password') : (isSwahili ? 'Onyesha nenosiri' : 'Show password')}
                      className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-pink-50 hover:text-pink-700"
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      type="button"
                    >
                      {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[10px]">
                    <CheckCircle2 className={`size-3.5 ${confirmPassword.length > 0 && confirmPassword === password ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span className={confirmPassword.length > 0 && confirmPassword === password ? 'font-bold text-emerald-700' : 'text-slate-400'}>
                      {isSwahili ? 'Manenosiri yanafanana' : 'Passwords match'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div aria-live="polite" className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold leading-5 text-rose-700" role="alert">
                <BadgeCheck className="mt-0.5 size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {statusMessage && (
              <div aria-live="polite" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800" role="status">
                <CheckCircle2 className="size-4 shrink-0" />
                {statusMessage}
              </div>
            )}

            {isSignup && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <input
                  checked={acceptedTerms}
                  className="mt-0.5 size-4 shrink-0 accent-emerald-600"
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                  type="checkbox"
                />
                <span className="text-[11px] leading-5 text-slate-600">
                  {isSwahili ? 'Nimesoma na nakubali ' : 'I have read and agree to the '}
                  <Link className="font-extrabold text-brand-800 underline" href="/terms">
                    {isSwahili ? 'Masharti ya Huduma' : 'Terms of Service'}
                  </Link>
                  {isSwahili ? ' na ' : ' and '}
                  <Link className="font-extrabold text-brand-800 underline" href="/privacy">
                    {isSwahili ? 'Sera ya Faragha' : 'Privacy Policy'}
                  </Link>
                  .
                </span>
              </label>
            )}

            <button
              className={`auth-submit ${submitLaunching ? 'is-launching' : ''} ${motionState === 'success' && busyKind === 'password' ? 'is-success' : ''}`}
              disabled={busy}
              type="submit"
            >
              <span className={`auth-submit-icon ${submitLaunching ? 'is-launching' : ''} ${motionState === 'success' && busyKind === 'password' ? 'is-success' : ''}`}>
                {motionState === 'success' && busyKind === 'password'
                  ? <CheckCircle2 className="size-5" />
                  : isSignup
                    ? <Rocket className="size-5" />
                    : <PlaneTakeoff className="size-5" />}
              </span>
              <span className="relative z-10 flex-1 text-center">
                {busy && busyKind === 'password'
                  ? motionState === 'success'
                    ? (isSwahili ? 'Tayari! Tunaingia…' : 'All set! Taking off…')
                    : isSignup
                      ? (isSwahili ? 'Inatengeneza akaunti…' : 'Creating your account…')
                      : (isSwahili ? 'Inaingia kwenye akaunti…' : 'Signing you in…')
                  : isSignup ? t('signupAction') : t('loginAction')}
              </span>
              {motionState !== 'success' && <ArrowRight className="relative z-10 size-4" />}
              <span aria-hidden="true" className="auth-submit-fill" />
            </button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-2 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-500">
              {isSignup
                ? (isSwahili ? 'Tayari una akaunti?' : 'Already have an account?')
                : (isSwahili ? 'Bado huna akaunti?' : "Don't have an account yet?")}
            </p>
            <Link
              className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-extrabold text-violet-800 transition hover:-translate-y-0.5 hover:border-pink-200 hover:bg-pink-50 hover:text-pink-800"
              href={isSignup ? '/login' : '/signup'}
            >
              {isSignup
                ? (isSwahili ? 'Ingia kwenye akaunti' : 'Sign in instead')
                : (isSwahili ? 'Tengeneza akaunti' : 'Create an account')}
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <p className="mt-4 text-center text-[9px] font-medium text-slate-400">
            {t('languageHint', { locale })}
          </p>
        </section>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[9px] font-semibold text-slate-400">
          <ShieldCheck className="size-3.5 text-emerald-600" />
          {isSwahili ? 'Taarifa zako zinalindwa. Usimshirikishe mtu nenosiri lako.' : 'Your details are protected. Never share your password.'}
        </p>
      </div>
    </main>
  );
}
