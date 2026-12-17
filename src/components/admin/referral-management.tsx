'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { BadgeCheck, Copy, PauseCircle, PlayCircle, RefreshCw, Search, UserPlus, Wallet, ShieldCheck, SlidersHorizontal } from 'lucide-react';

type Ambassador = {
  id: string; user_id: string; username: string; whatsapp: string | null; code: string;
  status: 'active' | 'suspended'; reward_tsh: number; total_referrals: number;
  qualified_referrals: number; pending_referrals: number; on_hold_referrals: number;
  rejected_referrals: number; earned_tsh: number; paid_tsh: number; balance_tsh: number;
};
type Referral = {
  id: string; user_id: string; username: string; whatsapp: string | null; status: string;
  reward_tsh: number; qualification_reason: string | null; review_note: string | null;
  reviewed_at: string | null; reviewed_by_username: string | null;
  attributed_at: string; qualified_at: string | null;
  ambassador_id: string; ambassador_code: string; ambassador_username: string;
};
type Payout = {
  id: string; amount_tsh: number; payment_method: string; transaction_reference: string;
  note: string | null; paid_at: string; ambassador_code: string; ambassador_username: string;
  recorded_by_username: string | null;
};
type Candidate = { id: string; username: string; whatsapp: string | null; created_at: string };
type Payload = {
  summary: { ambassadors: number; referredUsers: number; qualifiedUsers: number; pendingUsers: number;
    onHoldUsers: number; earnedTsh: number; paidTsh: number; outstandingTsh: number };
  ambassadors: Ambassador[]; referrals: Referral[]; payouts: Payout[]; candidates: Candidate[];
  settings: { rewardTsh: number; unlimitedReferrals: boolean; automaticPayments: boolean };
};

const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';
const primary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50';
const field = 'min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10';

function tsh(value: number) { return 'TSh ' + Math.round(Number(value || 0)).toLocaleString('en-TZ'); }
function dateLabel(value: string) { return new Date(value).toLocaleDateString('en-TZ', { day: '2-digit', month: 'short', year: 'numeric' }); }

export function ReferralManagement() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [data, setData] = useState<Payload | null>(null);
  const [selectedUser, setSelectedUser] = useState('');
  const [rewardInput, setRewardInput] = useState('500');
  const [reviewFor, setReviewFor] = useState<Referral | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'pending' | 'on_hold' | 'rejected'>('on_hold');
  const [reviewNote, setReviewNote] = useState('');
  const [search, setSearch] = useState('');
  const [payoutFor, setPayoutFor] = useState<Ambassador | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('mpesa');
  const [reference, setReference] = useState('');
  const [paidDate, setPaidDate] = useState(new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Dar_es_Salaam' }));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const copy = sw ? {
    title: 'Usimamizi wa Referral', subtitle: 'Ambassadors, watumiaji walioletwa na kumbukumbu za malipo.',
    ambassadors: 'Ambassadors', referred: 'Walioletwa', qualified: 'Waliostahili', pending: 'Wanasubiri',
    earned: 'Jumla iliyostahili', paid: 'Iliyolipwa', balance: 'Baki la kulipa',
    add: 'Mteue ambassador', choose: 'Chagua mtumiaji wa kumpa code', create: 'Tengeneza referral code',
    none: 'Hakuna ambassador bado.', code: 'Code', user: 'Mtumiaji', refs: 'Referrals', earnedShort: 'Ameshinda',
    balanceShort: 'Bado kulipa', actions: 'Vitendo', active: 'Hai', paused: 'Imesitishwa',
    suspend: 'Sitisha', activate: 'Washa', copyLink: 'Nakili link', payout: 'Rekodi malipo',
    allReferrals: 'Watumiaji waliojiunga', referralStatus: 'Hali', ambassador: 'Ambassador',
    qualifiedStatus: 'Qualified', pendingStatus: 'Pending', holdStatus: 'On hold', rejectedStatus: 'Rejected',
    reason: 'Sababu ya qualification', joined: 'Alijiunga', history: 'Historia ya malipo',
    method: 'Njia ya malipo', amount: 'Kiasi (TSh)', txn: 'Namba ya muamala / reference',
    date: 'Tarehe ya malipo', note: 'Maelezo (si lazima)', savePayout: 'Hifadhi malipo',
    close: 'Funga', noReferrals: 'Bado hakuna referrals.', noPayouts: 'Bado hakuna malipo yaliyorekodiwa.',
    noCandidates: 'Hakuna watumiaji wanaoweza kuteuliwa.', search: 'Tafuta jina au referral code…',
    automatic: 'Referral qualification na hesabu ni automatic; kutuma pesa ni manual.',
    linkCopied: 'Referral link imenakiliwa.', saved: 'Mabadiliko yamehifadhiwa.',
    rewardSettings: 'Mipangilio ya zawadi', rewardDescription: 'Weka kiasi kinacholipwa kwa kila referral anayestahili.', alreadyQualifiedNote: 'Zawadi za waliokwisha qualify hazibadiliki.',
    rewardAmount: 'Kiasi kwa kila referral (TSh)', saveReward: 'Hifadhi kiasi',
    review: 'Kagua / badilisha', reviewTitle: 'Kagua referral', targetStatus: 'Hali mpya',
    reviewNote: 'Sababu / maelezo ya Admin', noteRequired: 'Andika sababu kwa On Hold au Rejected.',
    reopen: 'Rudisha Pending', saveReview: 'Hifadhi mabadiliko',
    loadError: 'Imeshindikana kupakia Referral Management.', actionError: 'Hatua haikukamilika. Tafadhali jaribu tena.',
  } : {
    title: 'Referral Management', subtitle: 'Ambassadors, referred users and manual payout records.',
    ambassadors: 'Ambassadors', referred: 'Referred users', qualified: 'Qualified', pending: 'Pending',
    earned: 'Rewards earned', paid: 'Already paid', balance: 'Outstanding balance',
    add: 'Appoint ambassador', choose: 'Choose an eligible user', create: 'Create referral code',
    none: 'No ambassadors yet.', code: 'Code', user: 'User', refs: 'Referrals', earnedShort: 'Earned',
    balanceShort: 'Outstanding', actions: 'Actions', active: 'Active', paused: 'Suspended',
    suspend: 'Suspend', activate: 'Activate', copyLink: 'Copy link', payout: 'Record payout',
    allReferrals: 'Referred users', referralStatus: 'Status', ambassador: 'Ambassador',
    qualifiedStatus: 'Qualified', pendingStatus: 'Pending', holdStatus: 'On hold', rejectedStatus: 'Rejected',
    reason: 'Qualification reason', joined: 'Joined', history: 'Payout history',
    method: 'Payment method', amount: 'Amount (TSh)', txn: 'Transaction reference',
    date: 'Payment date', note: 'Note (optional)', savePayout: 'Save payout record',
    close: 'Close', noReferrals: 'No referrals yet.', noPayouts: 'No payouts recorded yet.',
    noCandidates: 'No eligible users available.', search: 'Search username or referral code…',
    automatic: 'Referral qualification and reward calculation are automatic; money transfers are manual.',
    linkCopied: 'Referral link copied.', saved: 'Changes saved.',
    rewardSettings: 'Referral reward settings', rewardDescription: 'Set the reward paid for each referral that qualifies.', alreadyQualifiedNote: 'Already-qualified rewards remain unchanged.',
    rewardAmount: 'Reward per qualified referral (TSh)', saveReward: 'Save reward',
    review: 'Review / update', reviewTitle: 'Review referral', targetStatus: 'New status',
    reviewNote: 'Admin reason / note', noteRequired: 'Add a reason when choosing On Hold or Rejected.',
    reopen: 'Reopen as Pending', saveReview: 'Save review',
    loadError: 'Could not load Referral Management.', actionError: 'The action could not be completed. Please try again.',
  };

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/referrals', { cache: 'no-store' });
    if (!response.ok) throw new Error('load_failed');
    const payload = await response.json() as Payload;
    setData(payload);
    setRewardInput(String(payload.settings.rewardTsh));
  }, []);
  useEffect(() => { void load().catch(() => setError(copy.loadError)); }, [load, copy.loadError]);

  async function act(payload: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/referrals', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'action_failed');
      await load(); setNotice(copy.saved); return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.actionError); return false;
    } finally { setBusy(false); }
  }

  async function copyLink(code: string) {
    const url = window.location.origin + '/' + locale + '/signup?ref=' + encodeURIComponent(code);
    try { await navigator.clipboard.writeText(url); setNotice(copy.linkCopied); }
    catch { setError(url); }
  }

  const filteredAmbassadors = useMemo(() => (data?.ambassadors ?? []).filter((row) =>
    (row.username + ' ' + row.code).toLowerCase().includes(search.toLowerCase())), [data, search]);
  const filteredReferrals = useMemo(() => (data?.referrals ?? []).filter((row) =>
    (row.username + ' ' + row.ambassador_username + ' ' + row.ambassador_code).toLowerCase().includes(search.toLowerCase())), [data, search]);

  if (!data) return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">{error || 'Loading Referral Management…'}</div>;

  const s = data.summary;
  const statCards = [
    [copy.ambassadors, s.ambassadors, 'bg-violet-50 text-violet-700'],
    [copy.referred, s.referredUsers, 'bg-slate-100 text-slate-700'],
    [copy.qualified, s.qualifiedUsers, 'bg-emerald-50 text-emerald-700'],
    [copy.pending, s.pendingUsers, 'bg-amber-50 text-amber-800'],
    [copy.earned, tsh(s.earnedTsh), 'bg-cyan-50 text-cyan-800'],
    [copy.paid, tsh(s.paidTsh), 'bg-blue-50 text-blue-700'],
    [copy.balance, tsh(s.outstandingTsh), 'bg-rose-50 text-rose-700'],
  ];

  return (
    <div className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-[#062A24] via-[#0D5544] to-[#146B54] p-5 text-white shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-emerald-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-100">CHUOBASKET · CAMPUS GROWTH</p>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{copy.title}</h1>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-white/75">{copy.subtitle}</p></div>
          <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-wider text-emerald-50">TSh {data.settings.rewardTsh} / referral</div>
        </div>
      </header>

      <section className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs font-semibold text-emerald-900">
        <div className="flex items-center gap-2"><BadgeCheck className="size-4" /> {copy.automatic}</div>
        <p className="mt-1 text-[10px] font-medium leading-5 text-emerald-800/80">Qualified: a new user publishes a listing with an image, or sends a meaningful product enquiry that receives a reply. Account creation alone does not earn a reward.</p>
      </section>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">{notice}</div>}

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {statCards.map(([label, value, tone]) => <article key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <p className="text-[10px] font-bold text-slate-500">{label}</p><p className="mt-2 text-xl font-black tabular-nums text-slate-950 sm:text-2xl">{value}</p>
          <span className={'mt-2 inline-flex rounded-full px-2 py-1 text-[8px] font-extrabold ' + tone}>LIVE TOTAL</span></article>)}
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2"><SlidersHorizontal className="mt-0.5 size-4 text-emerald-700" />
            <div><h2 className="text-sm font-black text-slate-950">{copy.rewardSettings}</h2>
              <p className="mt-1 text-[10px] text-slate-500">{copy.rewardDescription} {copy.alreadyQualifiedNote}</p></div></div>
          <form className="flex w-full flex-wrap gap-2 sm:w-auto" onSubmit={async (event) => {
            event.preventDefault();
            await act({ action: 'set_reward', rewardTsh: Number(rewardInput) });
          }}>
            <label className="min-w-[180px] flex-1 text-[10px] font-bold text-slate-600 sm:flex-none">{copy.rewardAmount}
              <input className={field + ' mt-1'} type="number" min="1" max="100000000" step="1" required value={rewardInput}
                onChange={(event) => setRewardInput(event.target.value)} /></label>
            <button className={primary + ' self-end'} type="submit" disabled={busy || !rewardInput || Number(rewardInput) < 1}>
              {copy.saveReward}</button>
          </form>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-black text-slate-950">{copy.add}</h2>
          <p className="mt-1 text-[10px] text-slate-500">Each ambassador gets one unique CB code and unlimited referrals.</p></div>
          <button className={button} onClick={() => void load()} disabled={busy}><RefreshCw className="size-3.5" /> Refresh</button></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
          <select className={field} value={selectedUser} onChange={(event) => setSelectedUser(event.target.value)}>
            <option value="">{copy.choose}</option>
            {data.candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>@{candidate.username}{candidate.whatsapp ? ' · ' + candidate.whatsapp : ''}</option>)}
          </select>
          <button className={primary} disabled={!selectedUser || busy} onClick={async () => { const ok = await act({ action: 'create_ambassador', userId: selectedUser }); if (ok) setSelectedUser(''); }}>
            <UserPlus className="size-4" /> {copy.create}</button>
        </div>
        {!data.candidates.length && <p className="mt-2 text-[10px] text-slate-400">{copy.noCandidates}</p>}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-black text-slate-950">{copy.ambassadors}</h2>
          <label className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className={field + ' pl-9'} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={copy.search} /></label></div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[850px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="p-3">{copy.user}</th><th className="p-3">{copy.code}</th><th className="p-3">{copy.refs}</th><th className="p-3">{copy.earnedShort}</th><th className="p-3">{copy.balanceShort}</th><th className="p-3">{copy.referralStatus}</th><th className="p-3">{copy.actions}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAmbassadors.map((row) => <tr key={row.id} className="align-top">
              <td className="p-3"><strong className="text-slate-900">@{row.username}</strong><p className="mt-1 text-[10px] text-slate-400">{row.whatsapp || '—'}</p></td>
              <td className="p-3"><span className="rounded-lg bg-emerald-50 px-2 py-1 font-black text-emerald-800">{row.code}</span></td>
              <td className="p-3"><strong>{row.total_referrals}</strong><p className="mt-1 text-[10px] text-slate-400">{row.qualified_referrals} qualified · {row.pending_referrals} pending</p></td>
              <td className="p-3 font-bold text-slate-800">{tsh(row.earned_tsh)}<p className="mt-1 text-[10px] font-medium text-slate-400">{tsh(row.paid_tsh)} paid</p></td>
              <td className="p-3 font-black text-rose-700">{tsh(row.balance_tsh)}</td>
              <td className="p-3"><span className={'rounded-full px-2 py-1 text-[9px] font-black ' + (row.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800')}>{row.status === 'active' ? copy.active : copy.paused}</span></td>
              <td className="p-3"><div className="flex flex-wrap gap-1.5">
                <button className={button} onClick={() => void copyLink(row.code)}><Copy className="size-3.5" /> {copy.copyLink}</button>
                {row.balance_tsh > 0 && <button className={primary} onClick={() => { setPayoutFor(row); setAmount(String(row.balance_tsh)); setReference(''); setNote(''); }}><Wallet className="size-3.5" /> {copy.payout}</button>}
                <button className={button} disabled={busy} onClick={() => void act({ action: 'set_ambassador_status', ambassadorId: row.id, status: row.status === 'active' ? 'suspended' : 'active' })}>
                  {row.status === 'active' ? <PauseCircle className="size-3.5" /> : <PlayCircle className="size-3.5" />}{row.status === 'active' ? copy.suspend : copy.activate}</button>
              </div></td>
            </tr>)}
            {!filteredAmbassadors.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">{copy.none}</td></tr>}
          </tbody></table></div>
      </section>

      <section className="space-y-3"><h2 className="text-lg font-black text-slate-950">{copy.allReferrals}</h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[960px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="p-3">{copy.user}</th><th className="p-3">{copy.ambassador}</th><th className="p-3">{copy.referralStatus}</th><th className="p-3">{copy.reason}</th><th className="p-3">{copy.joined}</th><th className="p-3">{copy.amount}</th><th className="p-3">{copy.actions}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{filteredReferrals.map((row) => <tr key={row.id} className="align-top">
            <td className="p-3"><strong>@{row.username}</strong><p className="text-[10px] text-slate-400">{row.whatsapp || '—'}</p></td>
            <td className="p-3"><strong>@{row.ambassador_username}</strong><p className="text-[10px] text-emerald-700">{row.ambassador_code}</p></td>
            <td className="p-3"><span className={'rounded-full px-2 py-1 text-[9px] font-black ' + (row.status === 'qualified' ? 'bg-emerald-50 text-emerald-700' : row.status === 'pending' ? 'bg-amber-50 text-amber-800' : row.status === 'on_hold' ? 'bg-orange-50 text-orange-800' : 'bg-rose-50 text-rose-700')}>{row.status === 'qualified' ? copy.qualifiedStatus : row.status === 'pending' ? copy.pendingStatus : row.status === 'on_hold' ? copy.holdStatus : copy.rejectedStatus}</span></td>
            <td className="max-w-[260px] p-3 text-[10px] text-slate-500">{row.qualification_reason || row.review_note || '—'}
              {row.reviewed_by_username && <p className="mt-1 text-[9px] text-slate-400">Reviewed by @{row.reviewed_by_username}</p>}</td>
            <td className="whitespace-nowrap p-3 text-slate-500">{dateLabel(row.attributed_at)}</td>
            <td className="whitespace-nowrap p-3 font-bold">{row.status === 'qualified' ? tsh(row.reward_tsh) : '—'}</td>
            <td className="p-3">{row.status !== 'qualified' && <button className={button} disabled={busy}
              onClick={() => { setReviewFor(row); setReviewStatus(row.status === 'pending' ? 'on_hold' : 'pending'); setReviewNote(row.review_note || ''); }}>
              <ShieldCheck className="size-3.5" /> {copy.review}</button>}</td>
          </tr>)}{!filteredReferrals.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">{copy.noReferrals}</td></tr>}</tbody>
        </table></div>
      </section>

      <section className="space-y-3"><h2 className="text-lg font-black text-slate-950">{copy.history}</h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[680px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="p-3">{copy.ambassador}</th><th className="p-3">{copy.amount}</th><th className="p-3">{copy.method}</th><th className="p-3">{copy.txn}</th><th className="p-3">{copy.date}</th><th className="p-3">Recorded by</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{data.payouts.map((row) => <tr key={row.id}>
            <td className="p-3"><strong>@{row.ambassador_username}</strong><p className="text-[10px] text-emerald-700">{row.ambassador_code}</p></td>
            <td className="p-3 font-black text-emerald-700">{tsh(row.amount_tsh)}</td><td className="p-3 uppercase text-slate-600">{row.payment_method}</td>
            <td className="p-3 font-mono text-[10px] text-slate-600">{row.transaction_reference}</td><td className="whitespace-nowrap p-3 text-slate-500">{dateLabel(row.paid_at)}</td>
            <td className="p-3 text-slate-500">{row.recorded_by_username || 'Admin'}</td>
          </tr>)}{!data.payouts.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">{copy.noPayouts}</td></tr>}</tbody>
        </table></div>
      </section>

      {reviewFor && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-3" role="dialog" aria-modal="true">
        <form className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl" onSubmit={async (event) => {
          event.preventDefault();
          const ok = await act({ action: 'set_referral_status', attributionId: reviewFor.id, status: reviewStatus,
            reviewNote: reviewNote.trim() || undefined });
          if (ok) setReviewFor(null);
        }}>
          <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-black text-slate-950">{copy.reviewTitle} · @{reviewFor.username}</h2>
            <p className="mt-1 text-xs text-slate-500">@{reviewFor.ambassador_username} · {reviewFor.ambassador_code}</p></div>
            <button type="button" className={button} onClick={() => setReviewFor(null)}>{copy.close}</button></div>
          <label className="block text-xs font-bold text-slate-600">{copy.targetStatus}
            <select className={field + ' mt-1'} value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value as 'pending' | 'on_hold' | 'rejected')}>
              <option value="pending">{copy.pendingStatus}</option><option value="on_hold">{copy.holdStatus}</option><option value="rejected">{copy.rejectedStatus}</option>
            </select></label>
          <label className="block text-xs font-bold text-slate-600">{copy.reviewNote}
            <textarea className={field + ' mt-1 min-h-24'} maxLength={500} required={reviewStatus !== 'pending'} value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)} placeholder={copy.noteRequired} /></label>
          <div className="flex justify-end gap-2"><button type="button" className={button} onClick={() => setReviewFor(null)}>{copy.close}</button>
            <button className={primary} type="submit" disabled={busy || (reviewStatus !== 'pending' && !reviewNote.trim())}>{copy.saveReview}</button></div>
        </form>
      </div>}

      {payoutFor && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3" role="dialog" aria-modal="true">
        <form className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl" onSubmit={async (event) => {
          event.preventDefault();
          const ok = await act({ action: 'record_payout', ambassadorId: payoutFor.id, amountTsh: Number(amount),
            paymentMethod: method, transactionReference: reference.trim(), note: note.trim() || undefined,
            paidAt: new Date(paidDate + 'T12:00:00+03:00').toISOString() });
          if (ok) setPayoutFor(null);
        }}>
          <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-black text-slate-950">{copy.payout} · @{payoutFor.username}</h2><p className="mt-1 text-xs text-slate-500">{payoutFor.code} · {tsh(payoutFor.balance_tsh)} available</p></div>
            <button type="button" className={button} onClick={() => setPayoutFor(null)}>{copy.close}</button></div>
          <label className="block text-xs font-bold text-slate-600">{copy.amount}<input className={field + ' mt-1'} type="number" min="1" max={payoutFor.balance_tsh} step="1" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
          <label className="block text-xs font-bold text-slate-600">{copy.method}<select className={field + ' mt-1'} value={method} onChange={(event) => setMethod(event.target.value)}>
            <option value="mpesa">M-Pesa</option><option value="tigopesa">Tigo Pesa</option><option value="airtelmoney">Airtel Money</option><option value="halopesa">HaloPesa</option><option value="bank">Bank</option><option value="cash">Cash</option><option value="other">Other</option>
          </select></label>
          <label className="block text-xs font-bold text-slate-600">{copy.txn}<input className={field + ' mt-1'} maxLength={120} minLength={3} required value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. MPESA-..." /></label>
          <label className="block text-xs font-bold text-slate-600">{copy.date}<input className={field + ' mt-1'} type="date" required value={paidDate} onChange={(event) => setPaidDate(event.target.value)} /></label>
          <label className="block text-xs font-bold text-slate-600">{copy.note}<input className={field + ' mt-1'} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} /></label>
          <div className="flex justify-end gap-2"><button type="button" className={button} onClick={() => setPayoutFor(null)}>{copy.close}</button>
            <button className={primary} type="submit" disabled={busy || !amount || Number(amount) < 1 || Number(amount) > payoutFor.balance_tsh}>{copy.savePayout}</button></div>
        </form>
      </div>}
    </div>
  );
}
