'use client';

import { useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import { ArrowRight, GraduationCap, LoaderCircle } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { UniversityPicker } from '@/components/auth/university-picker';

export function ChooseUniversityForm() {
  const locale = useLocale();
  const router = useRouter();
  const isSwahili = locale === 'sw';
  const [universityId, setUniversityId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!universityId || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/profile/university', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ universityId }),
      });
      if (!response.ok) throw new Error();
      router.replace('/mine');
      router.refresh();
    } catch {
      setError(isSwahili ? 'Chuo hakijahifadhiwa. Tafadhali jaribu tena.' : 'We could not save your university. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
      <UniversityPicker isSwahili={isSwahili} onChange={setUniversityId} value={universityId} />
      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700" role="alert">{error}</p>}
      <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-button-gradient px-5 py-3 text-sm font-extrabold text-brand-button shadow-lime-glow transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50" disabled={!universityId || busy} type="submit">
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <GraduationCap className="size-4" />}
        {busy ? (isSwahili ? 'Inahifadhi…' : 'Saving…') : (isSwahili ? 'Endelea' : 'Continue')}
        {!busy && <ArrowRight className="size-4" />}
      </button>
    </form>
  );
}
