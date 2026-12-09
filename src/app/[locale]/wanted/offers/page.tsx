import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { MyWantedOffers } from '@/components/wanted/my-wanted-offers';
import { requireMarketplaceUser } from '@/lib/marketplace-user';

export default async function MyWantedOffersPage() {
  const [user, locale] = await Promise.all([requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  return <MyWantedOffers />;
}
