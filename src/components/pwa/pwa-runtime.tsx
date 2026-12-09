'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function PwaRuntime() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [online, setOnline] = useState(true);
  const [reconnected, setReconnected] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [iosInstallHint, setIosInstallHint] = useState(false);
  const [showInstallOffer, setShowInstallOffer] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    const userAgent = navigator.userAgent;
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const isIOS = /iPad|iPhone|iPod/i.test(userAgent);
    const isChrome = /(Chrome|CriOS)\//i.test(userAgent)
      && !/(Edg|OPR|SamsungBrowser|YaBrowser)\//i.test(userAgent);
    setIosInstallHint(isIOS && !standalone);
    // Keep an in-page install option visible on Chrome even when the browser
    // has not fired beforeinstallprompt yet. The native prompt remains browser-controlled.
    setShowInstallOffer(!standalone && (isChrome || isIOS));

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
      setShowInstallOffer(true);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setShowInstallOffer(false);
      setInstallHelpOpen(false);
    };
    const onOffline = () => { setOnline(false); setReconnected(false); };
    const onOnline = () => {
      setOnline(true);
      setReconnected(true);
      window.setTimeout(() => setReconnected(false), 5000);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  async function installApp() {
    if (installing) return;
    if (!installPrompt) {
      setInstallHelpOpen((open) => !open);
      return;
    }

    setInstalling(true);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === 'accepted') {
        setShowInstallOffer(false);
        setInstallHelpOpen(false);
      } else {
        setInstallHelpOpen(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  const connectionClass = online
    ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
    : 'border border-amber-200 bg-amber-50 text-amber-950';

  return (
    <>
      {(!online || reconnected) && (
        <div className={'fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-xl rounded-2xl px-4 py-3 text-xs font-bold shadow-xl sm:bottom-6 ' + connectionClass} role="status" aria-live="polite">
          {online ? (sw ? 'Umeunganishwa tena. Taarifa mpya zinapakia.' : 'You’re back online. New updates are loading.') : (sw ? 'Huna intaneti. Ujumbe uliokwisha kutumwa umehifadhiwa; ujumbe na taarifa mpya zitapakia ukiunganishwa tena.' : 'You’re offline. Sent messages are safe on the server; new messages and updates will load when you reconnect.')}
        </div>
      )}

      {showInstallOffer && (
        <div className="pwa-install-offer fixed inset-x-3 bottom-24 z-[80] mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:bottom-6">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl">📲</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900">{sw ? 'Sakinisha ChuoBasket' : 'Install ChuoBasket'}</p>
            <p className="mt-1 text-[10px] leading-4 text-slate-500">
              {sw ? 'Weka app kwenye Home Screen ili ifunguke kama app ya simu.' : 'Add the app to your Home Screen and open it like a normal phone app.'}
            </p>
            {installHelpOpen && (
              <p className="mt-2 rounded-xl bg-blue-50 p-2.5 text-[10px] leading-4 text-blue-900">
                {iosInstallHint
                  ? (sw ? 'Kwenye Safari: bonyeza Share, chagua “Add to Home Screen”, kisha bonyeza Add.' : 'In Safari: tap Share, choose “Add to Home Screen”, then tap Add.')
                  : (sw ? 'Kwenye Chrome: bonyeza menyu ⋮ juu kulia, chagua “Install app” au “Add to Home screen”, kisha thibitisha.' : 'In Chrome: tap the ⋮ menu, choose “Install app” or “Add to Home screen”, then confirm.')}
              </p>
            )}
          </div>
          <button
            className="rounded-full bg-brand-700 px-4 py-2.5 text-[10px] font-extrabold text-white disabled:opacity-50"
            disabled={installing}
            onClick={() => void installApp()}
            type="button"
          >
            {installing
              ? (sw ? 'Inasakinisha…' : 'Installing…')
              : installPrompt
                ? (sw ? 'Sakinisha' : 'Install')
                : (sw ? 'Jinsi ya kusakinisha' : 'How to install')}
          </button>
          <button
            aria-label={sw ? 'Funga' : 'Dismiss'}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-base font-bold text-slate-400 hover:bg-slate-100"
            onClick={() => { setShowInstallOffer(false); setInstallHelpOpen(false); }}
            type="button"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
