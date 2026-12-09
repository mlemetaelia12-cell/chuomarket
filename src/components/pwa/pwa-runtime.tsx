'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

export function PwaRuntime() {
  const locale = useLocale();
  const [online, setOnline] = useState(true);
  const [reconnected, setReconnected] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }

    const onOffline = () => {
      setOnline(false);
      setReconnected(false);
    };
    const onOnline = () => {
      setOnline(true);
      setReconnected(true);
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (online && !reconnected) return null;

  return (
    <div
      className={`fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-xl rounded-2xl px-4 py-3 text-xs font-bold shadow-xl sm:bottom-6 ${online ? 'border border-emerald-200 bg-emerald-50 text-emerald-900' : 'border border-amber-200 bg-amber-50 text-amber-950'}`}
      role="status"
      aria-live="polite"
    >
      {online
        ? (locale === 'sw' ? 'Umeunganishwa tena. Vuta upya taarifa ili kuona mabadiliko ya hivi karibuni.' : 'You’re back online. Refresh to load the latest updates.')
        : (locale === 'sw' ? 'Huna intaneti. Ujumbe uliokwisha kutumwa umehifadhiwa; ujumbe na taarifa mpya zitapakia ukiunganishwa tena.' : 'You’re offline. Sent messages are safe on the server; new messages and updates will load when you reconnect.')}
    </div>
  );
}
