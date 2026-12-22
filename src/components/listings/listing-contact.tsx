'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Flag, LoaderCircle, MessageCircle, Phone } from 'lucide-react';

type BaseProps = {
  listingId: string;
  title: string;
  loggedIn: boolean;
  isSw: boolean;
};

type NoticeType = 'success' | 'error';

/**
 * Shared client handlers for the listing contact actions. These mirror the
 * existing marketplace API contract: conversation creation for chat/offers
 * and the WhatsApp number reveal endpoint.
 */
function useListingContact({ listingId, title, loggedIn, isSw }: BaseProps) {
  const t = useTranslations('Browse');
  const router = useRouter();

  const [chatBusy, setChatBusy] = useState(false);
  const [waBusy, setWaBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeType, setNoticeType] = useState<NoticeType>('error');

  async function startChat() {
    if (!loggedIn) {
      router.push('/login');
      return;
    }
    if (chatBusy) return;
    setChatBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/messages/conversations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ listingId }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (!response.ok || !result.id) {
        setNotice(
          result.error === 'own_listing'
            ? (isSw
              ? 'Huwezi kuanzisha chat na tangazo lako.'
              : 'You cannot chat about your own listing.')
            : (result.error === 'listing_unavailable'
              ? (isSw ? 'Bidhaa hii haipatikani tena.' : 'This listing is no longer available.')
              : t('actionFailed')),
        );
        setNoticeType('error');
        return;
      }
      router.push(`/messages/${result.id}`);
    } catch {
      setNotice(t('actionFailed'));
      setNoticeType('error');
    } finally {
      setChatBusy(false);
    }
  }

  async function contactSeller() {
    if (!loggedIn) {
      setNotice(t('loginToContact'));
      setNoticeType('error');
      return;
    }

    setWaBusy(true);
    setNotice('');

    try {
      const response = await fetch(`/api/listings/${listingId}/whatsapp`, {
        method: 'POST',
      });

      const result = (await response.json()) as {
        phone?: string;
        error?: string;
      };

      if (response.status === 429) {
        setNotice(t('dailyLimit'));
        setNoticeType('error');
        return;
      }

      if (!response.ok || !result.phone) {
        setNotice(
          result.error === 'seller_phone_missing'
            ? t('sellerPhoneMissing')
            : t('actionFailed'),
        );
        setNoticeType('error');
        return;
      }

      let phone = result.phone;

      if (phone.startsWith('0')) {
        phone = `255${phone.slice(1)}`;
      }

      const message = t('whatsappMessage', { title });

      window.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    } catch {
      setNotice(t('actionFailed'));
      setNoticeType('error');
    } finally {
      setWaBusy(false);
    }
  }

  return { startChat, contactSeller, chatBusy, waBusy, notice, noticeType };
}

function NoticeLine({
  notice,
  noticeType,
  compact = false,
}: {
  notice: string;
  noticeType: NoticeType;
  compact?: boolean;
}) {
  return (
    <div
      aria-live="polite"
      className={`flex items-start gap-2 rounded-xl border text-xs leading-5 ${
        noticeType === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-rose-200 bg-rose-50 text-rose-700'
      } ${compact ? 'p-2' : 'p-3'}`}
      role="status"
    >
      {noticeType === 'success' ? (
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
      ) : (
        <Flag className="mt-0.5 size-3.5 shrink-0" />
      )}
      <span>{notice}</span>
    </div>
  );
}

/** Side-by-side CTAs for the desktop/mobile product panel. */
export function ListingContactButtons({ className = '', ...props }: BaseProps & { className?: string }) {
  const t = useTranslations('Browse');
  const { startChat, contactSeller, chatBusy, waBusy, notice, noticeType } =
    useListingContact(props);

  return (
    <div className={className}>
      <div className="grid grid-cols-2 gap-3">
        <button
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-3 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          disabled={chatBusy || waBusy}
          onClick={() => void startChat()}
          type="button"
        >
          {chatBusy ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <MessageCircle className="size-4" />
          )}
          <span className="truncate">
            {props.loggedIn ? `💬 ${props.isSw ? 'Chat / Toa ofa' : 'Chat / Make Offer'}` : `💬 ${t('loginToChat')}`}
          </span>
        </button>

        <button
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#16A34A] bg-white px-3 py-3 text-xs font-extrabold text-[#16A34A] transition hover:bg-[#16A34A]/10 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          disabled={waBusy || chatBusy}
          onClick={() => void contactSeller()}
          type="button"
        >
          {waBusy ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Phone className="size-4" />
          )}
          <span className="truncate">📞 {t('whatsapp')}</span>
        </button>
      </div>

      {notice && <div className="mt-3"><NoticeLine notice={notice} noticeType={noticeType} /></div>}
    </div>
  );
}

/**
 * Sticky bottom action bar for mobile. Sits above the floating bottom
 * navigation (which is `bottom-5` and ~56px tall), hence `bottom-20`.
 */
export function ListingStickyBar(props: BaseProps) {
  const t = useTranslations('Browse');
  const { startChat, contactSeller, chatBusy, waBusy, notice, noticeType } =
    useListingContact(props);

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 md:hidden">
      <div className="rounded-2xl border border-divider bg-white/95 p-3 shadow-[0_-8px_30px_rgba(15,23,42,0.14)] backdrop-blur-xl">
        {notice && (
          <div className="mb-2">
            <NoticeLine notice={notice} noticeType={noticeType} compact />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-2 py-2.5 text-xs font-extrabold text-white shadow-sm transition active:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={chatBusy || waBusy}
            onClick={() => void startChat()}
            type="button"
          >
            {chatBusy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <MessageCircle className="size-4" />
            )}
            <span className="truncate">
              {props.loggedIn ? `💬 ${props.isSw ? 'Chat / Ofa' : 'Chat / Offer'}` : `💬 ${t('loginToChat')}`}
            </span>
          </button>

          <button
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#16A34A] bg-white px-2 py-2.5 text-xs font-extrabold text-[#16A34A] transition active:bg-[#16A34A]/10 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={waBusy || chatBusy}
            onClick={() => void contactSeller()}
            type="button"
          >
            {waBusy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Phone className="size-4" />
            )}
            <span className="truncate">📞 {t('whatsapp')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}