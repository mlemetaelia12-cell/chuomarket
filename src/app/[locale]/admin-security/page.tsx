import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { TwoFactorForm } from '@/components/admin/two-factor-form';
import { getAdminIdentity } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminSecurityPage() {
  const [actor, locale] = await Promise.all([getAdminIdentity(), getLocale()]);
  if (!actor) redirect(`/${locale}`);
  return <TwoFactorForm next={actor.role === 'superadmin' ? '/superadmin' : '/admin'} />;
}
