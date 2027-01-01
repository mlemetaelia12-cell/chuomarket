'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Activity, Clock3 } from 'lucide-react';

function formatTsh(value: number): string {
  return `TSh ${Math.round(value).toLocaleString('en-TZ')}`;
}

type Report = {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  listingId: string | null;
  communityPostId: string | null;
  reportedUserId: string | null;
  reporter: string;
};

type AdminData = {
  reports: Report[];
  analytics?: {
    totalUsers: number;
    activeSellers: number;
    publishedListings: number;
    openReports: number;
    pushEnabledUsers: number;
    activeTransactions: number;
    completedTransactions: number;
    weeklyPriceAlerts: number;
    popularCategories: { category: string; count: number }[];
    weeklyActivity: { users: number; listings: number; reports: number; messages: number };
    payments: { revenueTsh: number; completedCount: number; pendingCount: number; failedCount: number; methods: { method: string; count: number; revenueTsh: number }[] };
  };
  stats?: { users: number; newUsers30Days: number; revenueTsh: number };
  orders?: {
    id: string;
    username: string;
    type: string;
    amountTsh: number;
    status: string;
    paymentMethod: string | null;
    createdAt: string;
  }[];
  plans?: {
    id: string;
    code: string;
    name: string;
    priceTsh: number;
    durationDays: number;
    active: boolean;
  }[];
  users?: {
    id: string;
    authUserId: string | null;
    username: string;
    role: string;
    banned: boolean;
    banExpires: string | null;
    banReason?: string | null;
    createdAt: string;
  }[];
};

type ActionPayload = Record<string, string | number>;

async function sendAction(payload: ActionPayload) {
  const response = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(result.error ?? 'action_failed');
}

const baseButton =
  'inline-flex min-h-9 items-center justify-center rounded-lg border border-divider bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:border-brand-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButton =
  'inline-flex min-h-9 items-center justify-center rounded-lg bg-brand-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const fieldClass =
  'min-h-10 min-w-0 rounded-lg border border-divider bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/10';

export function AdminConsole({ superadmin }: { superadmin: boolean }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const copy = sw
    ? {
        loading: 'Inapakia eneo la usimamizi…',
        loadError: 'Imeshindikana kupakia taarifa za usimamizi.',
        actionError: 'Hatua haikukamilika. Jaribu tena.',
        saved: 'Mabadiliko yamehifadhiwa.',
        reports: 'Foleni ya ripoti',
        noReports: 'Hakuna ripoti mpya.',
        submittedBy: 'imetumwa na',
        listing: 'Tangazo',
        post: 'Chapisho la jamii',
        user: 'Mtumiaji',
        unspecified: 'Haijabainishwa',
        reviewing: 'Inakaguliwa',
        resolved: 'Imetatuliwa',
        dismissed: 'Imepuuzwa',
        removeListing: 'Ficha tangazo',
        removePost: 'Futa chapisho',
        ban: 'Zuia akaunti',
        suspend: 'Simamisha kwa muda',
        suspensionDuration: 'Muda wa kusimamisha',
        suspendedUntil: 'Imesimamishwa hadi',
        permanentBan: 'Zuio la kudumu',
        archiveAccount: 'Futa akaunti (hifadhi historia)',
        archived: 'Imehifadhiwa / imeondolewa',
        confirmArchive: 'Andika username hii kuthibitisha kuondoa akaunti: ',
        confirmListing: 'Ficha tangazo hili kwa wanunuzi?',
        confirmPost: 'Una uhakika unataka kufuta chapisho hili kabisa?',
        overview: 'Muhtasari wa jukwaa',
        allUsers: 'Watumiaji wote',
        newUsers: 'Watumiaji wapya · siku 30',
        revenue: 'Mapato yaliyokamilika',
        pricing: 'Bei za mipango',
        days: 'siku',
        save: 'Hifadhi bei',
        users: 'Usimamizi wa watumiaji',
        active: 'Hai',
        banned: 'Imezuiwa',
        demote: 'Ondoa mamlaka ya admin',
        promote: 'Mpe mamlaka ya admin',
        unban: 'Ruhusu akaunti',
        resetTwoFactor: 'Weka upya hatua mbili',
        confirmTwoFactor: 'Weka upya uthibitisho wa hatua mbili wa admin huyu?',
        tempPassword: 'Toa nenosiri la muda',
        confirmTempPassword: 'Hakikisha kwanza kwamba unaongea na mwenye akaunti. Toa nenosiri la muda kwa',
        tempPasswordShown: 'Nenosiri la muda (linaonyeshwa mara moja). Mwambie alibadilishe baada ya kuingia.',
        noPassword: 'Akaunti hii inaingia kwa Google, haina nenosiri.',
        orders: 'Malipo ya hivi karibuni',
        buyer: 'Mnunuzi',
        type: 'Aina',
        amount: 'Kiasi',
        status: 'Hali',
        date: 'Tarehe',
        actionFailed: 'Hatua haikukamilika.',
      }
    : {
        loading: 'Loading admin workspace…',
        loadError: 'Could not load admin data.',
        actionError: 'The action could not be completed. Please try again.',
        saved: 'Changes saved.',
        reports: 'Reports queue',
        noReports: 'No reports found.',
        submittedBy: 'submitted by',
        listing: 'Listing',
        post: 'Community post',
        user: 'User',
        unspecified: 'Not specified',
        reviewing: 'Reviewing',
        resolved: 'Resolved',
        dismissed: 'Dismissed',
        removeListing: 'Hide listing',
        removePost: 'Remove post',
        ban: 'Ban account',
        suspend: 'Suspend temporarily',
        suspensionDuration: 'Suspension duration',
        suspendedUntil: 'Suspended until',
        permanentBan: 'Permanent ban',
        archiveAccount: 'Delete account (preserve history)',
        archived: 'Archived / removed',
        confirmArchive: 'Type this username to confirm account removal: ',
        confirmListing: 'Hide this listing from buyers?',
        confirmPost: 'Permanently remove this community post?',
        overview: 'Platform overview',
        allUsers: 'Total users',
        newUsers: 'New users · 30 days',
        revenue: 'Completed revenue',
        pricing: 'Plan pricing',
        days: 'days',
        save: 'Save price',
        users: 'User management',
        active: 'Active',
        banned: 'Banned',
        demote: 'Demote to user',
        promote: 'Promote to admin',
        unban: 'Unban account',
        resetTwoFactor: 'Reset two-step sign-in',
        confirmTwoFactor: 'Reset two-step sign-in for this admin?',
        tempPassword: 'Give temporary password',
        confirmTempPassword: 'First make sure you are talking to the account owner. Give a temporary password to',
        tempPasswordShown: 'Temporary password (shown once). Ask them to change it after signing in.',
        noPassword: 'This account signs in with Google and has no password.',
        orders: 'Recent payments',
        buyer: 'Buyer',
        type: 'Type',
        amount: 'Amount',
        status: 'Status',
        date: 'Date',
        actionFailed: 'The action could not be completed.',
      };

  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [suspensionDays, setSuspensionDays] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [temporary, setTemporary] = useState<{ username: string; password: string } | null>(null);
  const [health, setHealth] = useState<{ status: string; checkedAt: string; checks: { name: string; status: string; detail: string }[] } | null>(null);

  const load = useCallback(async () => {
    const response = await fetch('/api/admin', { cache: 'no-store' });
    if (!response.ok) throw new Error('load_failed');
    setData((await response.json()) as AdminData);
  }, []);

  useEffect(() => {
    void load().catch(() => setError(copy.loadError));
  }, [copy.loadError, load]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/admin/health', { cache: 'no-store' });
        if (!response.ok) return;
        const result = await response.json();
        if (active) setHealth(result);
      } catch { /* health monitoring must not break the admin workspace */ }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  async function run(payload: ActionPayload) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await sendAction(payload);
      await load();
      setNotice(copy.saved);
    } catch {
      setError(copy.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function giveTemporaryPassword(userId: string, username: string) {
    if (busy || !window.confirm(`${copy.confirmTempPassword} @${username}?`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    setTemporary(null);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'temporary_password', userId }),
      });
      const result = (await response.json()) as { password?: string; error?: string };
      if (result.password) setTemporary({ username, password: result.password });
      else setError(result.error === 'no_password_account' ? copy.noPassword : copy.actionError);
    } catch {
      setError(copy.actionError);
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const payments = data?.analytics?.payments;
    const columns = data?.orders?.length
      ? [['Order ID', 'Buyer', 'Type', 'Amount TSh', 'Status', 'Payment method', 'Date'], ...data.orders.map((row) => [row.id, row.username, row.type, row.amountTsh, row.status, row.paymentMethod ?? '', row.createdAt])]
      : [['Payment method', 'Transactions', 'Completed revenue TSh'], ...(payments?.methods ?? []).map((row) => [row.method, row.count, row.revenueTsh])];
    const csv = columns.map((row) => row.map((value) => '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',')).join('\\r\\n');
    const url = URL.createObjectURL(new Blob(['\\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chuobasket-payment-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    window.print();
  }

  const statusLabels: Record<string, string> = {
    reviewing: copy.reviewing,
    resolved: copy.resolved,
    dismissed: copy.dismissed,
  };

  if (!data) {
    return (
      <div
        className="rounded-2xl border border-divider bg-white p-5 text-sm text-slate-500 shadow-card"
        role="status"
      >
        {error || copy.loading}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-[#102C4B] to-[#123D56] p-4 text-white shadow-lg sm:p-5">
        <div className="pointer-events-none absolute -right-12 -top-16 size-48 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-200">CHUOBASKET / CONTROL CENTER</p><h2 className="mt-1 text-lg font-black">{copy.overview}</h2><p className="mt-1 text-[10px] text-white/55">{sw ? 'Takwimu, usalama na uendeshaji wa jukwaa' : 'Analytics, security and platform operations'}</p></div>
          <span className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-cyan-100"><Activity className="size-5" /></span>
        </div>
      </div>
      <div className="no-print flex flex-wrap justify-end gap-2">
        <button className={baseButton} onClick={exportCsv} type="button">{sw ? "Pakua CSV" : "Export CSV"}</button>
        <button className={baseButton} onClick={exportPdf} type="button">{sw ? "Chapisha / PDF" : "Print / Save PDF"}</button>
      </div>
      {health && (
        <section aria-label={sw ? "Afya ya mfumo" : "Platform health"} className="rounded-2xl border border-divider bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-sm font-black text-ink">{sw ? "Afya ya jukwaa" : "Platform health"}</h2><p className="mt-1 text-[10px] text-slate-500">{sw ? "Ukaguzi wa huduma muhimu" : "Core service checks"} · {new Date(health.checkedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</p></div>
            <span className={"rounded-full px-3 py-1 text-[10px] font-black " + (health.status === "healthy" ? "bg-emerald-50 text-emerald-700" : health.status === "unhealthy" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800")}>{health.status.toUpperCase()}</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{health.checks.map((check) => <article key={check.name} className="rounded-xl border border-slate-100 bg-slate-50 p-3"><div className="flex items-center justify-between gap-2"><strong className="text-xs text-slate-800">{check.name}</strong><span className="text-[9px] font-black uppercase text-slate-500">{check.status}</span></div><p className="mt-1 text-[10px] leading-4 text-slate-500">{check.detail}</p></article>)}</div>
        </section>
      )}
      {data.analytics && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-700">LIVE MARKETPLACE</p><h2 className="mt-1 text-xl font-black text-ink">{sw ? 'Takwimu za ChuoBasket' : 'Marketplace analytics'}</h2></div>
            <span className="text-[9px] font-semibold text-slate-400">{sw ? 'Takwimu za sasa · shughuli za siku 7' : 'Current totals · 7-day activity'}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              [sw ? 'Watumiaji wote' : 'Total users', data.analytics.totalUsers, 'bg-slate-100 text-slate-700'],
              [sw ? 'Wauzaji hai' : 'Active sellers', data.analytics.activeSellers, 'bg-emerald-50 text-emerald-700'],
              [sw ? 'Matangazo hai' : 'Live listings', data.analytics.publishedListings, 'bg-blue-50 text-blue-700'],
              [sw ? 'Ripoti wazi' : 'Open reports', data.analytics.openReports, 'bg-rose-50 text-rose-700'],
              [sw ? 'Ujumbe · siku 7' : 'Messages · 7 days', data.analytics.weeklyActivity.messages, 'bg-violet-50 text-violet-700'],
            ].map(([label, value, tone]) => <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4" key={String(label)}><p className="text-[9px] font-bold text-slate-500">{label}</p><p className="mt-1 text-2xl font-black tabular-nums text-slate-900">{Number(value).toLocaleString('en-TZ')}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[8px] font-extrabold ${tone}`}>{sw ? 'Takwimu' : 'Metric'}</span></article>)}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              [sw ? 'Push notifications' : 'Push subscribers', data.analytics.pushEnabledUsers, 'bg-cyan-50 text-cyan-800'],
              [sw ? 'Miamala inayoendelea' : 'Active transactions', data.analytics.activeTransactions, 'bg-amber-50 text-amber-800'],
              [sw ? 'Miamala iliyokamilika' : 'Completed transactions', data.analytics.completedTransactions, 'bg-emerald-50 text-emerald-800'],
              [sw ? 'Tahadhari za bei · siku 7' : 'Price alerts · 7 days', data.analytics.weeklyPriceAlerts, 'bg-violet-50 text-violet-800'],
            ].map(([label, value, tone]) => <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4" key={String(label)}><p className="text-[9px] font-bold text-slate-500">{label}</p><p className="mt-1 text-2xl font-black tabular-nums text-slate-900">{Number(value).toLocaleString('en-TZ')}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[8px] font-extrabold ${tone}`}>{sw ? 'Takwimu' : 'Metric'}</span></article>)}
          </div>
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="text-xs font-extrabold text-slate-900">{sw ? 'Kategoria maarufu' : 'Popular categories'}</h3>
              <div className="mt-3 space-y-3">
                {data.analytics.popularCategories.length ? data.analytics.popularCategories.map((row) => {
                  const max = Math.max(...data.analytics!.popularCategories.map((item) => item.count), 1);
                  const label = ({ books: sw ? 'Vitabu' : 'Books', electronics: sw ? 'Elektroniki' : 'Electronics', clothes: sw ? 'Nguo' : 'Clothes', utensils: sw ? 'Vyombo' : 'Utensils', other: sw ? 'Nyingine' : 'Other' } as Record<string,string>)[row.category] ?? row.category;
                  return <div key={row.category}><div className="mb-1 flex items-center justify-between text-[10px]"><span className="font-bold capitalize text-slate-700">{label}</span><span className="font-black tabular-nums text-slate-500">{row.count}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" style={{ width: `${Math.max(4, row.count / max * 100)}%` }} /></div></div>;
                }) : <p className="text-xs text-slate-400">{sw ? 'Hakuna matangazo bado.' : 'No listings yet.'}</p>}
              </div>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="text-xs font-extrabold text-slate-900">{sw ? 'Shughuli za siku 7 zilizopita' : 'Platform activity · last 7 days'}</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  [sw ? 'Watumiaji wapya' : 'New users', data.analytics.weeklyActivity.users],
                  [sw ? 'Matangazo mapya' : 'New listings', data.analytics.weeklyActivity.listings],
                  [sw ? 'Ripoti mpya' : 'New reports', data.analytics.weeklyActivity.reports],
                  [sw ? 'Ujumbe mpya' : 'New messages', data.analytics.weeklyActivity.messages],
                ].map(([label, value]) => <div className="rounded-xl bg-slate-50 p-3" key={String(label)}><p className="text-[9px] font-semibold text-slate-500">{label}</p><p className="mt-1 text-xl font-black tabular-nums text-slate-900">{Number(value).toLocaleString('en-TZ')}</p></div>)}
              </div>
            </article>
          </div>
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-slate-900">{sw ? "Mapato na malipo" : "Revenue & payment analytics"}</h3>
              <span className="text-[10px] font-semibold text-slate-400">{sw ? "Takwimu za oda zote" : "All order records"}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                [sw ? "Mapato yaliyokamilika" : "Completed revenue", formatTsh(data.analytics.payments.revenueTsh)],
                [sw ? "Yaliyolipwa" : "Completed payments", data.analytics.payments.completedCount],
                [sw ? "Yanayosubiri" : "Pending payments", data.analytics.payments.pendingCount],
                [sw ? "Yaliyoshindikana" : "Failed payments", data.analytics.payments.failedCount],
              ].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-3"><p className="text-[9px] font-semibold text-slate-500">{label}</p><p className="mt-1 text-lg font-black tabular-nums text-slate-900">{value}</p></div>)}
            </div>
            {data.analytics.payments.methods.length > 0 && <div className="flex flex-wrap gap-2">{data.analytics.payments.methods.map((method) => <span key={method.method} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-700">{method.method}: {method.count} · {formatTsh(method.revenueTsh)}</span>)}</div>}
          </section>
        </section>
      )}
      {error && (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </p>
      )}

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-xl font-extrabold text-ink">{copy.reports}</h2>
          <span className="rounded-full bg-orange-soft px-3 py-1 text-xs font-bold text-orange-dark">
            {data.reports.length}
          </span>
        </div>
        {data.reports.length === 0 ? (
          <div className="rounded-2xl border border-divider bg-white p-5 text-sm text-slate-500">
            {copy.noReports}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {data.reports.map((report) => (
              <article
                className="flex min-w-0 flex-col gap-3 rounded-2xl border border-divider bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-lg"
                key={report.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-ink">{report.reason}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {copy.submittedBy} @{report.reporter} ·{' '}
                      {new Date(report.createdAt).toLocaleDateString(locale)}
                    </p>
                  </div>
                  <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold capitalize text-slate-700">
                    {statusLabels[report.status] ?? report.status}
                  </span>
                </div>
                {report.details && (
                  <p className="text-sm leading-6 text-slate-600">{report.details}</p>
                )}
                <p className="break-all text-xs text-slate-400">
                  {report.listingId
                    ? `${copy.listing}: ${report.listingId}`
                    : report.communityPostId
                      ? `${copy.post}: ${report.communityPostId}`
                      : `${copy.user}: ${report.reportedUserId ?? copy.unspecified}`}
                </p>
                <div className="mt-auto flex flex-wrap gap-2 border-t border-divider pt-3">
                  {(['reviewing', 'resolved', 'dismissed'] as const).map((status) => (
                    <button
                      className={baseButton}
                      disabled={busy}
                      key={status}
                      onClick={() =>
                        void run({ action: 'resolve_report', reportId: report.id, status })
                      }
                      type="button"
                    >
                      {statusLabels[status]}
                    </button>
                  ))}
                  {report.listingId && (
                    <button
                      className="inline-flex min-h-9 items-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(copy.confirmListing))
                          void run({ action: 'delete_listing', listingId: report.listingId! });
                      }}
                      type="button"
                    >
                      {copy.removeListing}
                    </button>
                  )}
                  {report.communityPostId && (
                    <button
                      className="inline-flex min-h-9 items-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(copy.confirmPost))
                          void run({
                            action: 'delete_community_post',
                            postId: report.communityPostId!,
                          });
                      }}
                      type="button"
                    >
                      {copy.removePost}
                    </button>
                  )}
                  {report.reportedUserId && (
                    <button
                      className={baseButton}
                      disabled={busy}
                      onClick={() =>
                        void run({ action: 'ban_user', userId: report.reportedUserId! })
                      }
                      type="button"
                    >
                      {copy.ban}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {!superadmin && (
        <>
          <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                [copy.allUsers, data.stats?.users ?? 0],
                [copy.newUsers, data.stats?.newUsers30Days ?? 0],
              ].map(([label, value]) => (
                <article className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-950 to-[#123D56] p-4 text-white shadow-lg" key={String(label)}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-100/70">{label}</p>
                  <p className="mt-2 text-2xl font-black tabular-nums">{value}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-cyan-700">IDENTITY CONTROL</p><h2 className="mt-1 text-xl font-extrabold text-ink">{copy.users}</h2></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">{data.users?.length ?? 0} / 100</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.users?.map((user) => {
                const timed = Boolean(user.banned && user.banExpires);
                const blocked = Boolean(user.banned && (!user.banExpires || new Date(user.banExpires).getTime() > Date.now()));
                return (
                  <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" key={user.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div><p className="text-sm font-extrabold text-ink">@{user.username}</p><p className="mt-1 text-[10px] text-slate-500">{user.role}</p></div>
                      <span className={`rounded-full px-3 py-1 text-[9px] font-extrabold ${blocked ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{blocked ? (timed ? copy.suspend : copy.banned) : copy.active}</span>
                    </div>
                    {blocked && user.banExpires && <p className="text-[10px] font-semibold text-amber-700">{copy.suspendedUntil}: {new Date(user.banExpires).toLocaleString(locale)}</p>}
                    <div className="mt-auto flex flex-wrap gap-2 border-t border-divider pt-3">
                      <button className={baseButton} disabled={busy} onClick={() => void run({ action: blocked ? 'unban_user' : 'ban_user', userId: user.id })} type="button">{blocked ? copy.unban : copy.ban}</button>
                      {!blocked && (
                        <>
                          <select aria-label={copy.suspensionDuration} className={`${fieldClass} min-h-9 w-24 text-[10px]`} onChange={(event) => setSuspensionDays((current) => ({ ...current, [user.id]: event.target.value }))} value={suspensionDays[user.id] ?? '7'}>
                            {[1, 3, 7, 14, 30, 90].map((days) => <option key={days} value={days}>{days} {copy.days}</option>)}
                          </select>
                          <button className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-bold text-amber-800 disabled:opacity-50" disabled={busy} onClick={() => void run({ action: 'suspend_user', userId: user.id, durationDays: Number(suspensionDays[user.id] ?? 7) })} type="button"><Clock3 className="size-3.5" />{copy.suspend}</button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      {superadmin && (
        <>
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-ink">{copy.overview}</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                [copy.allUsers, data.stats?.users ?? 0],
                [copy.newUsers, data.stats?.newUsers30Days ?? 0],
                [copy.revenue, formatTsh(data.stats?.revenueTsh ?? 0)],
              ].map(([label, value]) => (
                <article
                  className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-950 to-slate-800 p-4 text-white shadow-lg"
                  key={String(label)}
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-100/70">{label}</p>
                  <p className="mt-2 text-2xl font-black tabular-nums text-white">{value}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-ink">{copy.pricing}</h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {data.plans?.map((plan) => (
                <form
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-divider bg-white p-4 shadow-card"
                  key={plan.id}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void run({
                      action: 'update_plan',
                      planId: plan.id,
                      priceTsh: Number(form.get('priceTsh')),
                    });
                  }}
                >
                  <div className="min-w-32 flex-1">
                    <strong className="text-sm text-ink">{plan.name}</strong>
                    <p className="mt-1 text-xs text-slate-500">
                      {plan.code} · {plan.durationDays} {copy.days}
                    </p>
                  </div>
                  <label className="sr-only" htmlFor={`plan-price-${plan.id}`}>
                    {plan.name}
                  </label>
                  <input
                    className={`${fieldClass} w-32`}
                    defaultValue={plan.priceTsh}
                    id={`plan-price-${plan.id}`}
                    min="0"
                    name="priceTsh"
                    type="number"
                  />
                  <button className={primaryButton} disabled={busy} type="submit">
                    {copy.save}
                  </button>
                </form>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-cyan-700">IDENTITY CONTROL</p><h2 className="mt-1 text-xl font-extrabold text-ink">{copy.users}</h2></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">{data.users?.length ?? 0} / 100</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.users?.map((user) => {
                const timed = Boolean(user.banned && user.banExpires);
                const archived = user.banReason === 'ACCOUNT_ARCHIVED_BY_SUPERADMIN';
                const isActiveSuspension = !archived && Boolean(user.banned && (!user.banExpires || new Date(user.banExpires).getTime() > Date.now()));
                return (
                <article
                  className="relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-lg"
                  key={user.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <strong className="text-sm text-ink">@{user.username}</strong>
                      <p className="mt-1 text-xs text-slate-500">
                        {user.role} · {archived ? copy.archived : isActiveSuspension ? copy.banned : copy.active}
                      </p>
                    </div>
                    {archived ? (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{copy.archived}</span>
                    ) : isActiveSuspension ? (
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                        {timed ? copy.suspend : copy.banned}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        {copy.active}
                      </span>
                    )}
                  </div>
                  {user.banned && user.banExpires && (
                    <p className="text-[10px] font-semibold text-amber-700">{copy.suspendedUntil}: {new Date(user.banExpires).toLocaleString(locale)}</p>
                  )}
                  {user.role !== 'superadmin' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={baseButton}
                        disabled={busy || !user.authUserId}
                        onClick={() =>
                          void run({
                            action: 'set_role',
                            userId: user.id,
                            role: user.role === 'admin' ? 'user' : 'admin',
                          })
                        }
                        type="button"
                      >
                        {user.role === 'admin' ? copy.demote : copy.promote}
                      </button>
                      <button
                        className={baseButton}
                        disabled={busy || archived}
                        onClick={() => void run({ action: isActiveSuspension ? 'unban_user' : 'ban_user', userId: user.id })}
                        type="button"
                      >
                        {archived ? copy.archived : isActiveSuspension ? copy.unban : copy.ban}
                      </button>
                      {!isActiveSuspension && !archived && (
                        <>
                          <select
                            aria-label={copy.suspensionDuration}
                            className={`${fieldClass} min-h-9 w-28 text-[10px]`}
                            onChange={(event) => setSuspensionDays((current) => ({ ...current, [user.id]: event.target.value }))}
                            value={suspensionDays[user.id] ?? '7'}
                          >
                            {[1, 3, 7, 14, 30, 90].map((days) => <option key={days} value={days}>{days} {copy.days}</option>)}
                          </select>
                          <button className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50" disabled={busy} onClick={() => void run({ action: 'suspend_user', userId: user.id, durationDays: Number(suspensionDays[user.id] ?? 7) })} type="button">
                            <Clock3 className="size-3.5" />{copy.suspend}
                          </button>
                        </>
                      )}
                      {superadmin && user.role === 'user' && !user.banned && (
                        <button className={baseButton} disabled={busy} onClick={() => void giveTemporaryPassword(user.id, user.username)} type="button">
                          {copy.tempPassword}
                        </button>
                      )}
                      {temporary?.username === user.username && (
                        <p className="w-full rounded-lg bg-amber-50 p-3 text-xs text-amber-900" role="status">
                          {copy.tempPasswordShown}
                          <strong className="mt-1 block select-all font-mono text-base">{temporary.password}</strong>
                        </p>
                      )}
                      {superadmin && user.role === 'admin' && (
                        <button
                          className={baseButton}
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(copy.confirmTwoFactor)) void run({ action: 'reset_two_factor', userId: user.id });
                          }}
                          type="button"
                        >
                          {copy.resetTwoFactor}
                        </button>
                      )}
                      {superadmin && (
                        <p className="w-full text-xs text-slate-500" role="note">
                          <button
                            className="inline-flex min-h-9 items-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                            disabled={busy || archived}
                            onClick={() => {
                              const typed = window.prompt(copy.confirmArchive + user.username);
                              if (typed === user.username) {
                                void run({ action: 'delete_user', userId: user.id, confirmUsername: typed });
                              }
                            }}
                            type="button"
                          >
                            {archived ? copy.archived : copy.archiveAccount}
                          </button>
                        </p>
                      )}
                    </div>
                  )}
                </article>
              )})}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-cyan-700">PAYMENT MONITOR</p>
                <h2 className="mt-1 text-xl font-extrabold text-ink">{copy.orders}</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">{Math.min(data.orders?.length ?? 0, 12)} / {data.orders?.length ?? 0}</span>
            </div>
            {data.orders?.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {data.orders.slice(0, 12).map((order) => (
                  <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg" key={order.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-ink">@{order.username}</p>
                        <p className="mt-1 text-[10px] text-slate-500">{order.type}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-extrabold capitalize ${order.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : order.status === 'failed' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}>{order.status}</span>
                    </div>
                    <p className="mt-3 text-xl font-black tracking-tight text-slate-950">{formatTsh(order.amountTsh)}</p>
                    <div className="mt-3 flex items-center justify-between border-t border-divider pt-2 text-[9px] text-slate-400">
                      <span>{order.paymentMethod ?? '—'}</span>
                      <span>{new Date(order.createdAt).toLocaleDateString(locale)}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="rounded-2xl border border-divider bg-white p-5 text-sm text-slate-500">{copy.noReports}</p>}
          </section>
        </>
      )}
    </div>
  );
}
