'use client';

import { useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import { authClient } from '@/lib/auth-client';

const text = {
  en: {
    title: 'Change password', current: 'Current password', next: 'New password (8+ characters)', save: 'Save new password',
    saved: 'Password changed. Other devices have been signed out.', failed: 'Could not change it. Check your current password. Google accounts have no password here.',
  },
  sw: {
    title: 'Badilisha nenosiri', current: 'Nenosiri la sasa', next: 'Nenosiri jipya (herufi 8 au zaidi)', save: 'Hifadhi nenosiri jipya',
    saved: 'Nenosiri limebadilishwa. Vifaa vingine vimetolewa.', failed: 'Imeshindikana. Angalia nenosiri la sasa. Akaunti za Google hazina nenosiri hapa.',
  },
};

const field = 'mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm';

export function ChangePasswordForm() {
  const copy = useLocale() === 'sw' ? text.sw : text.en;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'saved' | 'failed' | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
      if (error) setResult('failed');
      else {
        setCurrent('');
        setNext('');
        setResult('saved');
      }
    } catch {
      setResult('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-3 rounded-[24px] border border-divider bg-white p-4 shadow-sm sm:p-5" onSubmit={submit}>
      <h2 className="text-base font-extrabold text-ink">{copy.title}</h2>
      <label className="block text-xs font-semibold">
        {copy.current}
        <input autoComplete="current-password" className={field} onChange={(event) => setCurrent(event.target.value)} type="password" value={current} />
      </label>
      <label className="block text-xs font-semibold">
        {copy.next}
        <input autoComplete="new-password" className={field} maxLength={128} onChange={(event) => setNext(event.target.value)} type="password" value={next} />
      </label>
      <button className="min-h-11 w-full rounded-xl bg-slate-900 px-4 text-sm font-bold text-white disabled:opacity-50" disabled={busy || !current || next.length < 8} type="submit">
        {copy.save}
      </button>
      {result && <p className={`text-xs font-semibold ${result === 'saved' ? 'text-emerald-700' : 'text-rose-700'}`} role="status">{copy[result]}</p>}
    </form>
  );
}
