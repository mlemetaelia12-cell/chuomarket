'use client';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function PwaRuntime() {
  const locale = useLocale();
  const [online, setOnline] = useState(true);
  const [reconnected, setReconnected] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [iosInstallHint, setIosInstallHint] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setIosInstallHint(/iPad|iPhone|iPod/.test(navigator.userAgent) && !standalone);
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);

    const onBeforeInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    const onOffline = () => { setOnline(false); setReconnected(false); };
    const onOnline = () => { setOnline(true); setReconnected(true); window.setTimeout(() => setReconnected(false), 5000); };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  async function installApp() {
    if (!installPrompt || installing) return;
    setInstalling(true);
    try { await installPrompt.prompt(); await installPrompt.userChoice; setInstallPrompt(null); }
    finally { setInstalling(false); }
  }

  return (
    <>
      {(!online || reconnected) && (
        <div className={`fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-xl rounded-2xl px-4 py-3 text-xs font-bold shadow-xl sm:bottom-6 ${online ? 'border border-emerald-200 bg-emerald-50 text-emerald-900' : 'border border-amber-200 bg-amber-50 text-amber-950'}`} role="status" aria-live="polite">
          {online ? (locale === 'sw' ? 'Umeunganishwa tena. Taarifa mpya zinapakia.' : 'You’re back online. New updates are loading.') : (locale === 'sw' ? 'Huna intaneti. Ujumbe uliokwisha kutumwa umehifadhiwa; ujumbe na taarifa mpya zitapakia ukiunganishwa tena.' : 'You’re offline. Sent messages are safe on the server; new messages and updates will load when you reconnect.')}
        </div>
      )}
      {(installPrompt || iosInstallHint) && (
        <div className="fixed inset-x-3 bottom-24 z-[80] mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:bottom-6">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900">{locale === 'sw' ? 'Sakinisha ChuoBasket' : 'Install ChuoBasket'}</p>
            <p className="mt-1 text-[10px] leading-4 text-slate-500">{iosInstallHint ? (locale === 'sw' ? 'Bonyeza Share kisha “Add to Home Screen”.' : 'Tap Share, then “Add to Home Screen”.') : (locale === 'sw' ? 'Fungua app kwa haraka kama app ya simu.' : 'Open ChuoBasket quickly like a mobile app.')}</p>
          </div>
          {installPrompt && <button className="rounded-full bg-brand-700 px-4 py-2.5 text-[10px] font-extrabold text-white disabled:opacity-50" disabled={installing} onClick={() => void installApp()} type="button">{installing ? (locale === 'sw' ? 'Inasakinisha…' : 'Installing…') : (locale === 'sw' ? 'Sakinisha' : 'Install')}</button>}
          <button aria-label={locale === 'sw' ? 'Funga' : 'Dismiss'} className="rounded-full px-2 py-1 text-xs font-bold text-slate-400" onClick={() => { setInstallPrompt(null); setIosInstallHint(false); }} type="button">×</button>
        </div>
      )}
    </>
  );
}
