'use client';

import { useEffect, useState } from 'react';
import { BellRing, BellOff, LoaderCircle } from 'lucide-react';
import { useLocale } from 'next-intl';

function decodeApplicationServerKey(value: string): Uint8Array {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

export function PushNotificationSettings() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const available = typeof window !== 'undefined'
      && 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window;
    setSupported(available);
    if (!available) return;
    void fetch('/api/push/subscriptions', { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() as Promise<{ subscribed: boolean }> : null)
      .then((data) => { if (data) setSubscribed(data.subscribed); })
      .catch(() => undefined);
  }, []);

  async function enable() {
    if (!supported || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error('not_configured');
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('permission_denied');

      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const ready = await navigator.serviceWorker.ready;
      const subscription = await ready.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(key) as BufferSource,
      });
      const response = await fetch('/api/push/subscriptions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error('save_failed');
      setSubscribed(true);
      setMessage(sw ? 'Notifications zimewashwa.' : 'Notifications are enabled.');
      void registration;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'failed';
      setMessage(reason === 'permission_denied'
        ? (sw ? 'Ruhusa ya notifications imekataliwa kwenye browser.' : 'Notification permission was denied in your browser.')
        : (sw ? 'Imeshindikana kuwasha notifications. Jaribu tena.' : 'Could not enable notifications. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch('/api/push/subscriptions', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw new Error('remove_failed');
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      setMessage(sw ? 'Notifications zimezimwa.' : 'Notifications are turned off.');
    } catch {
      setMessage(sw ? 'Imeshindikana kuzima notifications.' : 'Could not turn notifications off.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[24px] border border-divider bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          {subscribed ? <BellRing className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-ink">{sw ? 'Push notifications' : 'Push notifications'}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {sw
              ? 'Pokea ujumbe, punguzo la bei na taarifa za miamala hata app ikiwa haijafunguliwa.'
              : 'Receive messages, price drops and transaction updates while the app is not open.'}
          </p>
        </div>
        {supported && (
          <button
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-brand-700 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-brand-800 disabled:opacity-50"
            disabled={busy}
            onClick={() => void (subscribed ? disable() : enable())}
            type="button"
          >
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
            {subscribed
              ? (sw ? 'Zima' : 'Turn off')
              : (sw ? 'Washa' : 'Enable')}
          </button>
        )}
      </div>
      {!supported && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{sw ? 'Browser hii haitumii push notifications. Jaribu Chrome/Edge au sakinisha app kwenye Home Screen ya iPhone.' : 'This browser does not support push notifications. Try Chrome/Edge, or add the app to the iPhone Home Screen.'}</p>}
      {message && <p className="mt-3 text-xs font-semibold text-slate-600" role="status">{message}</p>}
    </section>
  );
}
