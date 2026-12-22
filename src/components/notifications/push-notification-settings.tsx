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
  if (bytes.length !== 65 || bytes[0] !== 4) throw new Error('invalid_vapid_key');
  return bytes;
}

function friendlyError(reason: string, sw: boolean): string {
  const messages: Record<string, [string, string]> = {
    permission_blocked: [
      'Ruhusa ya notifications imezuiwa. Fungua ruhusa za tovuti kwenye Chrome na uruhusu Notifications.',
      'Notifications are blocked. Open Chrome site settings and allow Notifications.',
    ],
    terms_required: [
      'Tafadhali fungua Masharti ya Huduma, kubali toleo la sasa, kisha ujaribu tena.',
      'Please review and accept the latest Terms of Service, then try again.',
    ],
    rate_limited: [
      'Umejaribu mara nyingi kwa muda mfupi. Subiri kidogo kisha ujaribu tena.',
      'Too many attempts in a short time. Please wait a little and try again.',
    ],
    push_not_configured: [
      'Huduma ya push notifications haijasanidiwa vizuri kwa sasa. Msimamizi anahitaji kukagua VAPID keys.',
      'Push notifications are not configured correctly yet. The administrator needs to check the VAPID keys.',
    ],
    push_storage_unavailable: [
      'Server imeshindwa kuhifadhi usajili wa notifications. Jaribu tena baadaye.',
      'The server could not save your notification subscription. Please try again later.',
    ],
    invalid_subscription: [
      'Browser imetoa subscription isiyokubalika. Refresh ukurasa na ujaribu tena.',
      'The browser returned an invalid subscription. Refresh the page and try again.',
    ],
    unauthorized: [
      'Session yako imeisha. Ingia tena kisha ujaribu kuwasha notifications.',
      'Your session has expired. Sign in again and enable notifications.',
    ],
    invalid_vapid_key: [
      'Public key ya notifications haiko sahihi. Msimamizi anahitaji kurekebisha VAPID configuration.',
      'The notification public key is invalid. The administrator needs to correct the VAPID configuration.',
    ],
    service_worker_failed: [
      'Service worker haijaanza vizuri. Hakikisha una intaneti, refresh ukurasa kisha ujaribu tena.',
      'The service worker did not start. Check your connection, refresh the page and try again.',
    ],
    network_error: [
      'Hakuna mawasiliano na server. Hakikisha una intaneti kisha ujaribu tena.',
      'Could not reach the server. Check your internet connection and try again.',
    ],
    save_failed: [
      'Server haikuweza kuhifadhi notifications. Jaribu tena.',
      'The server could not save notifications. Please try again.',
    ],
    status_failed: [
      'Imeshindikana kuthibitisha hali ya notifications. Refresh ukurasa ujaribu tena.',
      'Could not check notification status. Refresh the page and try again.',
    ],
  };
  const pair = messages[reason] || messages.save_failed;
  return pair[sw ? 0 : 1];
}

export function PushNotificationSettings() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const available =
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setSupported(available);
    if (!available) return;

    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch('/api/push/subscriptions', { cache: 'no-store' });
        const data = (await response.json().catch(() => ({}))) as {
          subscribed?: boolean;
          enabled?: boolean;
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || 'status_failed');
        if (cancelled) return;

        setEnabled(Boolean(data.enabled));
        if (!data.enabled) {
          setSubscribed(false);
          setMessage(friendlyError('push_not_configured', sw));
          return;
        }

        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        const ready = await navigator.serviceWorker.ready;
        const localSubscription = await ready.pushManager.getSubscription();

        if (!localSubscription || Notification.permission !== 'granted') {
          setSubscribed(false);
          return;
        }

        // A browser subscription survives sign-out. Rebind this device endpoint to
        // the account currently signed in, so push alerts go to the correct person.
        const syncResponse = await fetch('/api/push/subscriptions', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(localSubscription.toJSON()),
        });
        const syncResult = (await syncResponse.json().catch(() => ({}))) as {
          error?: string;
          ok?: boolean;
        };
        if (!syncResponse.ok || !syncResult.ok) throw new Error(syncResult.error || 'save_failed');
        if (!cancelled) setSubscribed(true);
      } catch (error) {
        if (cancelled) return;
        setMessage(friendlyError(error instanceof Error ? error.message : 'status_failed', sw));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sw]);

  async function enable() {
    if (!supported || busy || enabled === false) return;
    setBusy(true);
    setMessage('');
    try {
      if (Notification.permission === 'denied') throw new Error('permission_blocked');
      const permission =
        Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('permission_blocked');

      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error('invalid_vapid_key');
      const applicationServerKey = decodeApplicationServerKey(key);

      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const ready = await navigator.serviceWorker.ready;
      const pushManager = ready.pushManager || registration.pushManager;
      if (!pushManager) throw new Error('service_worker_failed');

      let subscription = await pushManager.getSubscription();
      if (subscription) {
        const previousKey = subscription.options.applicationServerKey;
        if (previousKey) {
          const previousBytes = new Uint8Array(previousKey);
          const matches =
            previousBytes.length === applicationServerKey.length &&
            previousBytes.every((value, index) => value === applicationServerKey[index]);
          if (!matches) {
            await subscription.unsubscribe();
            subscription = null;
          }
        }
      }

      if (!subscription) {
        subscription = await pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey as BufferSource,
        });
      }

      const response = await fetch('/api/push/subscriptions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string; ok?: boolean };
      if (!response.ok || !result.ok) throw new Error(result.error || 'save_failed');

      setSubscribed(true);
      setEnabled(true);
      setMessage(sw ? 'Notifications zimewashwa kikamilifu.' : 'Notifications are now enabled.');
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'save_failed';
      const mapped =
        reason === 'NotAllowedError'
          ? 'permission_blocked'
          : reason === 'InvalidAccessError' || reason === 'DataError'
            ? 'invalid_vapid_key'
            : reason === 'AbortError' || reason === 'InvalidStateError'
              ? 'service_worker_failed'
              : reason === 'TypeError' && !navigator.onLine
                ? 'network_error'
                : reason;
      setMessage(friendlyError(mapped, sw));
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
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) throw new Error(result.error || 'save_failed');
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      setMessage(sw ? 'Notifications zimezimwa.' : 'Notifications are turned off.');
    } catch (error) {
      setMessage(friendlyError(error instanceof Error ? error.message : 'save_failed', sw));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-divider bg-canvas-subtle p-3 sm:p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700">
          {subscribed ? <BellRing className="size-4" /> : <BellOff className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold text-ink">Push notifications</p>
          <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
            {sw
              ? 'Pokea ujumbe, punguzo la bei na taarifa za miamala hata app ikiwa haijafunguliwa.'
              : 'Receive messages, price drops and transaction updates while the app is not open.'}
          </p>
        </div>
        {supported && (
          <button
            aria-checked={subscribed}
            aria-label="Push notifications"
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${subscribed ? 'bg-brand-700' : 'bg-ink-subtle'}`}
            disabled={busy || enabled === false}
            onClick={() => void (subscribed ? disable() : enable())}
            role="switch"
            type="button"
          >
            {busy ? (
              <LoaderCircle className="absolute left-1/2 top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 animate-spin text-white" />
            ) : null}
            <span
              aria-hidden="true"
              className={`block size-5 rounded-full bg-white shadow transition-transform ${subscribed ? 'translate-x-[22px]' : 'translate-x-0.5'}`}
            />
          </button>
        )}
      </div>
      {!supported && (
        <p className="mt-3 rounded-lg bg-white p-3 text-[11px] text-ink-muted">
          {sw
            ? 'Browser hii haitumii push notifications. Jaribu Chrome au sakinisha app kwenye Home Screen ya iPhone.'
            : 'This browser does not support push notifications. Try Chrome, or add the app to the iPhone Home Screen.'}
        </p>
      )}
      {message && (
        <p className="mt-2 text-[11px] font-semibold text-ink-secondary" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
