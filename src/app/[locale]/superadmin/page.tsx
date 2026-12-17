import { AdminConsole } from '@/components/admin/admin-console';
import { V2Moderation } from '@/components/admin/v2-moderation';
import { IntelligenceUsagePanel } from '@/components/admin/intelligence-usage-panel';
import { requireRole } from '@/lib/session';
import { Link } from '@/i18n/navigation';

export default async function SuperadminPage() {
  await requireRole(['superadmin'] as const);
  return (
    <section className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#070F28] via-[#172554] to-[#312E81] p-5 text-white shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-60 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-fuchsia-200/20 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-fuchsia-100">CHUOBASKET · ROOT ACCESS</p>
            <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-4xl">Superadmin command center</h1>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-white/65">Platform intelligence, user governance, subscriptions, payments and AI provider analytics.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/referrals" className="rounded-2xl border border-emerald-200/30 bg-emerald-300/15 px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-emerald-100 transition hover:bg-emerald-300/25">Referral Management</Link>
            <span className="rounded-2xl border border-fuchsia-200/20 bg-white/10 px-4 py-3 text-[10px] font-extrabold uppercase tracking-widest text-fuchsia-100">PRIVILEGED</span>
          </div>
        </div>
      </header>
      <IntelligenceUsagePanel />
      <AdminConsole superadmin />
      <V2Moderation />
    </section>
  );
}
