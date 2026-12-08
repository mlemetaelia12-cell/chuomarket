import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { NotificationsFeed } from '@/components/notifications/notifications-feed';

export default async function NotificationsPage() {
  const [user, locale] = await Promise.all([requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  return <NotificationsFeed viewerId={user.id} />;
}
