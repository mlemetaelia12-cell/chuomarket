'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import { useRouter } from '@/i18n/navigation';

const text = {
  en: {
    title: 'Two-step sign-in', intro: 'Admin pages need a code from an authenticator app on your phone.',
    start: 'Set up', add: 'In your authenticator app, add an account and enter this key:', open: 'Open in authenticator app',
    code: '6-digit code', codeOrRecovery: '6-digit code or recovery code', confirm: 'Confirm', keep: 'Save these recovery codes now',
    keepNote: 'Each works once if you lose your phone. They are not shown again.', done: 'I have saved them',
    wrong_code: 'That code did not work. Wait for a new one and try again.', locked: 'Too many attempts. Try again in 15 minutes.',
    failed: 'Something went wrong. Reload and try again.', loading: 'Loading…',
  },
  sw: {
    title: 'Uthibitisho wa hatua mbili', intro: 'Kurasa za admin zinahitaji namba kutoka programu ya uthibitisho kwenye simu yako.',
    start: 'Weka sasa', add: 'Kwenye programu ya uthibitisho, ongeza akaunti kisha andika ufunguo huu:', open: 'Fungua kwenye programu ya uthibitisho',
    code: 'Namba ya tarakimu 6', codeOrRecovery: 'Namba ya tarakimu 6 au namba ya dharura', confirm: 'Thibitisha', keep: 'Hifadhi namba hizi za dharura sasa',
    keepNote: 'Kila moja inatumika mara moja ukipoteza simu. Hazitaonyeshwa tena.', done: 'Nimezihifadhi',
    wrong_code: 'Namba hiyo haikukubaliwa. Subiri mpya ujaribu tena.', locked: 'Umejaribu mara nyingi. Jaribu tena baada ya dakika 15.',
    failed: 'Hitilafu imetokea. Pakia upya ujaribu tena.', loading: 'Inapakia…',
  },
};

const button = 'min-h-11 w-full rounded-xl bg-slate-900 px-4 text-sm font-bold text-white disabled:opacity-50';

export function TwoFactorForm({ next }: { next: '/admin' | '/superadmin' }) {
  const copy = useLocale() === 'sw' ? text.sw : text.en;
  const router = useRouter();
  const [enrolled, setEnrolled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function enter() {
    router.replace(next);
    router.refresh();
  }

  useEffect(() => {
    fetch('/api/admin-security', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('load_failed');
        const data = await response.json() as { enrolled: boolean; verified: boolean };
        if (data.verified) { router.replace(next); return; }
        setEnrolled(data.enrolled);
      })
      .catch(() => setError(copy.failed));
  }, [copy.failed, next, router]);

  async function send(body: Record<string, string>) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin-security', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json() as { error?: string; secret?: string; uri?: string; recoveryCodes?: string[] };
      if (!response.ok) {
        setError(data.error === 'wrong_code' ? copy.wrong_code : data.error === 'locked' ? copy.locked : copy.failed);
      } else if (data.secret && data.uri) setSetup({ secret: data.secret, uri: data.uri });
      else if (data.recoveryCodes) setRecovery(data.recoveryCodes);
      else enter();
    } catch {
      setError(copy.failed);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send({ action: enrolled ? 'verify' : 'confirm', code });
  }

  return (
    <section className="mx-auto max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-extrabold text-ink">{copy.title}</h1>
      {recovery ? (
        <>
          <h2 className="font-bold text-ink">{copy.keep}</h2>
          <p className="text-sm text-slate-600">{copy.keepNote}</p>
          <ul className="grid grid-cols-2 gap-2 font-mono text-sm">{recovery.map((item) => <li key={item}>{item}</li>)}</ul>
          <button className={button} onClick={enter} type="button">{copy.done}</button>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">{copy.intro}</p>
          {enrolled === null && !error && <p className="text-sm">{copy.loading}</p>}
          {enrolled === false && !setup && (
            <button className={button} disabled={busy} onClick={() => void send({ action: 'setup' })} type="button">{copy.start}</button>
          )}
          {setup && (
            <div className="space-y-2 text-sm">
              <p>{copy.add}</p>
              <p className="break-all rounded-lg bg-slate-100 p-3 font-mono font-bold">{setup.secret}</p>
              <a className="font-bold underline" href={setup.uri}>{copy.open}</a>
            </div>
          )}
          {(enrolled || setup) && (
            <form className="space-y-3" onSubmit={submit}>
              <label className="block text-sm font-semibold">
                {enrolled ? copy.codeOrRecovery : copy.code}
                <input
                  autoComplete="one-time-code"
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-center text-lg tracking-widest"
                  maxLength={20}
                  onChange={(event) => setCode(event.target.value)}
                  value={code}
                />
              </label>
              <button className={button} disabled={busy || code.trim().length < 6} type="submit">{copy.confirm}</button>
            </form>
          )}
        </>
      )}
      {error && <p className="text-sm font-semibold text-rose-700" role="alert">{error}</p>}
    </section>
  );
}
