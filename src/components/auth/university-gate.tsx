'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';

export function UniversityGate() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (
      pathname === '/login' ||
      pathname === '/signup' ||
      pathname === '/choose-university' ||
      pathname.startsWith('/admin') ||
      pathname === '/admin-security' ||
      pathname.startsWith('/superadmin')
    ) return;

    let active = true;
    fetch('/api/profile/university', { cache: 'no-store' })
      .then(async (response) => {
        if (!active || response.status === 401 || !response.ok) return;
        const data = await response.json() as { universityId?: string | null };
        if (active && !data.universityId) router.replace('/choose-university');
      })
      .catch(() => undefined);

    return () => { active = false; };
  }, [pathname, router]);

  return null;
}
