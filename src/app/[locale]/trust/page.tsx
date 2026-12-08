import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { TrustCenter } from '@/components/trust/trust-center';

export default async function TrustPage() {
  const [user, locale] = await Promise.all([requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  return <TrustCenter />;
}
