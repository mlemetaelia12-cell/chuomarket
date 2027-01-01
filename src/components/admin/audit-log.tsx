'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

type Entry = { id: string; actorUsername: string | null; actorRole: string; action: string; details: Record<string, unknown>; createdAt: string };

export function AuditLog() {
  const locale = useLocale();
  const isSwahili = locale === 'sw';
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/admin/audit', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('load_failed');
        setEntries(((await response.json()) as { entries: Entry[] }).entries);
      })
      .catch(() => setFailed(true));
  }, []);

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="text-xl font-extrabold text-ink">{isSwahili ? 'Kumbukumbu za admin' : 'Admin activity log'}</h2>
      {failed && <p className="text-sm text-rose-700" role="alert">{isSwahili ? 'Imeshindikana kupakia.' : 'Could not load the log.'}</p>}
      {entries?.length === 0 && <p className="text-sm text-slate-500">{isSwahili ? 'Hakuna bado.' : 'Nothing yet.'}</p>}
      <ul className="max-h-96 divide-y divide-slate-100 overflow-auto text-xs">
        {entries?.map((entry) => (
          <li className="py-2" key={entry.id}>
            <strong>@{entry.actorUsername ?? '?'}</strong> ({entry.actorRole}) · {entry.action} · {new Date(entry.createdAt).toLocaleString(locale)}
            <p className="break-all text-slate-500">{Object.entries(entry.details).filter(([key]) => key !== 'action').map(([key, value]) => `${key}: ${String(value)}`).join(' · ')}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
