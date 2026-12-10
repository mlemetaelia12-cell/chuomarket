import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { MessagesWorkspace } from '@/components/messaging/messages-workspace';

export default async function MessagesPage() {
  const [user, locale] = await Promise.all([requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  return <MessagesWorkspace viewerId={user.id} activeConversationId={null} />;
}
