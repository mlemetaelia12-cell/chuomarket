import { notFound, redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { MessagesWorkspace } from '@/components/messaging/messages-workspace';

type Props = { params: Promise<{ id: string }> };

export default async function MessageThreadPage({ params }: Props) {
  const [{ id }, user, locale] = await Promise.all([params, requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <MessagesWorkspace viewerId={user.id} activeConversationId={id} />;
}
