import { getLocale } from 'next-intl/server';
import { AdminConsole } from '@/components/admin/admin-console';
import { V2Moderation } from '@/components/admin/v2-moderation';
import { SellerVerificationQueue } from '@/components/admin/seller-verification-queue';
import { requireRole } from '@/lib/session';
import { Link } from '@/i18n/navigation';

export default async function AdminPage() {
  const [session, locale] = await Promise.all([
    requireRole(['admin', 'superadmin'] as const),
    getLocale(),
  ]);
  const isSwahili = locale === 'sw';
  return (
    <section className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-[#102D4A] to-[#123D56] p-5 text-white shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-60 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-cyan-100">CHUOBASKET · COMMAND CENTER</p>
            <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-4xl">{isSwahili ? 'Paneli ya msimamizi' : 'Admin control room'}</h1>
            <p className="mt-2 text-xs text-white/65">{isSwahili ? 'Umeingia kama' : 'Signed in as'} @{session.user.username} · {session.user.role}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/referrals" className="rounded-2xl border border-emerald-200/30 bg-emerald-300/15 px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-emerald-100 transition hover:bg-emerald-300/25">
              Referral Management
            </Link>
            <span className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-[10px] font-extrabold uppercase tracking-widest text-cyan-100">SYSTEM ONLINE</span>
          </div>
        </div>
      </header>
      <AdminConsole superadmin={session.user.role === 'superadmin'} />
      <SellerVerificationQueue />
      <V2Moderation />
    </section>
  );
}
