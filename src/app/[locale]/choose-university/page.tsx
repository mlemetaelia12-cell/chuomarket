import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { GraduationCap, ShieldCheck } from 'lucide-react';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { ChooseUniversityForm } from '@/components/auth/choose-university-form';

export default async function ChooseUniversityPage() {
  const [user, locale] = await Promise.all([requireMarketplaceUser(), getLocale()]);
  if (!user) redirect(`/${locale}/login`);
  if (user.universityId) redirect(`/${locale}/mine`);
  const isSwahili = locale === 'sw';

  return (
    <main className="min-h-[70vh] px-4 py-8 sm:px-6 sm:py-12">
      <section className="mx-auto max-w-xl overflow-visible rounded-[28px] border border-divider bg-white p-5 shadow-card sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><GraduationCap className="size-6" /></div>
        <p className="mt-6 text-[10px] font-black uppercase tracking-[0.18em] text-brand-700">{isSwahili ? 'KARIBU CHUOBASKET' : 'WELCOME TO CHUOBASKET'}</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-ink sm:text-3xl">{isSwahili ? 'Chagua chuo chako' : 'Choose your university'}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">{isSwahili ? 'Taarifa hii itatusaidia kukuonyesha bidhaa, huduma na machapisho yanayohusiana na chuo chako.' : 'This helps us show you products, services and community posts relevant to your campus.'}</p>
        <ChooseUniversityForm />
        <p className="mt-5 flex items-center gap-2 text-[10px] leading-5 text-slate-400"><ShieldCheck className="size-4 shrink-0 text-emerald-600" />{isSwahili ? 'Taarifa ya chuo itahifadhiwa kwenye akaunti yako.' : 'Your university selection is saved to your account.'}</p>
      </section>
    </main>
  );
}
