import { ReferralManagement } from '@/components/admin/referral-management';
import { requireRole } from '@/lib/session';

export default async function AdminReferralsPage() {
  await requireRole(['admin', 'superadmin'] as const);
  return <ReferralManagement />;
}
