import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { MessagesInbox } from '@/components/messaging/messages-inbox';

export default async function MessagesPage() {
  const [user, locale] = await Promise.all([requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  return <MessagesInbox viewerId={user.id} />;
}
