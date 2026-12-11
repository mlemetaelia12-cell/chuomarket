'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Activity, AlertCircle, Bot, CheckCircle2, Clock3, Cpu, RefreshCw, Sparkles, Zap } from 'lucide-react';

type UsageData = {
  recentPage: { page: number; pageSize: number; totalCount: number; totalPages: number };
  activeModel: string;
  configuration: { groq: boolean; openai: boolean };
  summary: { totalCalls: number; successfulCalls: number; failedCalls: number; totalTokens: number; averageLatencyMs: number; todayCalls: number; monthCalls: number };
  series: { label: string; calls: number; errors: number }[];
  providers: { provider: string; model: string; calls: number; errors: number; tokens: number }[];
  features: { feature: string; calls: number; errors: number }[];
  recent: { id: string; provider: string; model: string; feature: string; status: string; inputTokens: number; outputTokens: number; totalTokens: number; latencyMs: number; errorCode: string | null; createdAt: string }[];
};

const fmt = (n: number) => n.toLocaleString('en-TZ');
export function IntelligenceUsagePanel() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [period, setPeriod] = useState<'24h' | '7d' | '30d'>('30d');
  const [page, setPage] = useState(1);
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [featureFilter, setFeatureFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<UsageData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const text = {
    title: sw ? 'Matumizi ya AI na API' : 'AI & API usage',
    subtitle: sw ? 'Ufuatiliaji wa Groq na OpenAI kwa takwimu za matumizi.' : 'Groq and OpenAI request analytics and usage telemetry.',
    calls: sw ? 'Jumla ya API calls' : 'Total API calls',
    today: sw ? 'Calls za leo' : 'Calls today',
    month: sw ? 'Calls za mwezi huu' : 'Calls this month',
    tokens: sw ? 'Tokens zilizotumika' : 'Tokens consumed',
    chart: sw ? 'Matumizi kwa muda' : 'Usage over time',
    providers: sw ? 'AI providers' : 'AI providers',
    features: sw ? 'Matumizi kwa huduma' : 'Usage by feature',
    recent: sw ? 'API calls za hivi karibuni' : 'Recent API calls',
    success: sw ? 'Zilizofanikiwa' : 'Successful',
    failed: sw ? 'Zilizoshindwa' : 'Failed',
    noData: sw ? 'Bado hakuna API calls zilizorekodiwa.' : 'No AI API calls recorded yet.',
    refresh: sw ? 'Sasisha' : 'Refresh',
    configured: sw ? 'Imewekwa' : 'Configured',
    awaiting: sw ? 'Subiri API key' : 'Awaiting API key',
    loadError: sw ? 'Takwimu hazikuweza kupakiwa. Tafadhali jaribu tena.' : 'Analytics could not load. Please refresh and try again.',
  };

  const load = useCallback(async () => {
    setError('');
    try {
      const query = new URLSearchParams({ period, page: String(page), provider: providerFilter, status: statusFilter, feature: featureFilter, search });
      const response = await fetch(`/api/superadmin/intelligence?${query.toString()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      setData(await response.json() as UsageData);
    } catch {
      setError(text.loadError);
    } finally {
      setLoading(false);
    }
  }, [period, page, providerFilter, statusFilter, featureFilter, search, text.loadError]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const card = 'rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#111d30]';
  const max = Math.max(1, ...(data?.series.map((p) => p.calls) ?? [1]));
  const labels: Record<string, [string, string]> = {
    generate_listing: ['Generate listing', 'Tengeneza tangazo'],
    improve_title: ['Improve title', 'Boresha jina'],
    improve_description: ['Improve description', 'Boresha maelezo'],
    search_products: ['AI product search', 'Utafutaji wa bidhaa'],
  };

  return (
    <section className="overflow-hidden rounded-[26px] border border-slate-200 bg-[#F8FAFF] shadow-lg dark:border-slate-800 dark:bg-[#0b1220] shadow-slate-950/5">
      <header className="relative isolate overflow-hidden bg-gradient-to-br from-[#0B1535] via-[#1E2A62] to-[#402A78] p-5 text-white sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-cyan-100"><Sparkles className="size-3.5" /> CHUOBASKET INTELLIGENCE ENGINE</span>
            <h2 className="mt-3 text-xl font-black tracking-tight sm:text-2xl">{text.title}</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-white/65">{text.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2"><p className="text-[8px] font-bold uppercase text-white/50">ACTIVE MODEL</p><p className="mt-1 max-w-[220px] truncate text-[10px] font-extrabold text-cyan-100">{data?.activeModel ?? '—'}</p></div>
            <button onClick={() => void load()} disabled={loading} type="button" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 py-2 text-[10px] font-extrabold text-indigo-950 hover:bg-cyan-50 disabled:opacity-50"><RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> {text.refresh}</button>
          </div>
        </div>
        <div className="relative mt-4 flex flex-wrap gap-2 text-[9px] font-bold">
          <span className="rounded-full border border-emerald-200/20 bg-emerald-300/10 px-3 py-1.5 text-emerald-100">Groq · {data?.configuration.groq ? text.configured : text.awaiting}</span>
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-white/80">OpenAI · {data?.configuration.openai ? text.configured : text.awaiting}</span>
        </div>
      </header>

      <div className="space-y-4 bg-[#F8FAFF] p-4 sm:p-5 dark:bg-[#0b1220]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:bg-slate-900">
            {([['24h', sw ? 'Saa 24' : '24 hours'], ['7d', sw ? 'Siku 7' : '7 days'], ['30d', sw ? 'Siku 30' : '30 days']] as const).map(([v, label]) => <button key={v} onClick={() => { setPeriod(v); setPage(1); }} type="button" className={`rounded-lg px-3 py-2 text-[10px] font-extrabold ${period === v ? 'bg-indigo-950 text-white' : 'text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'}`}>{label}</button>)}
          </div>
          <span className="text-[9px] font-semibold text-slate-400">Tanzania time · EAT</span>
        </div>
        {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">{error}</p> : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [Activity, text.calls, data?.summary.totalCalls ?? 0, data?.summary.successfulCalls ?? 0, 'bg-indigo-50 text-indigo-700'],
            [Zap, text.today, data?.summary.todayCalls ?? 0, 0, 'bg-cyan-50 text-cyan-700'],
            [Cpu, text.month, data?.summary.monthCalls ?? 0, 0, 'bg-violet-50 text-violet-700'],
            [Bot, text.tokens, data?.summary.totalTokens ?? 0, data?.summary.averageLatencyMs ?? 0, 'bg-fuchsia-50 text-fuchsia-700'],
          ].map(([Icon, label, value, detail, tone]) => {
            const I = Icon as typeof Activity;
            return <article className={card} key={String(label)}><span className={`flex size-9 items-center justify-center rounded-xl ${tone}`}><I className="size-4" /></span><p className="mt-3 text-[9px] font-bold text-slate-500 dark:text-slate-400">{String(label)}</p><p className="mt-2 text-2xl font-black tabular-nums text-slate-950">{fmt(Number(value))}</p><p className="mt-1 text-[9px] text-slate-400">{label === text.tokens ? `${fmt(Number(detail))} ms avg latency` : detail ? `${fmt(Number(detail))} ${text.success.toLowerCase()}` : ' '}</p></article>;
          })}
        </div>

        <div className="grid gap-3 lg:grid-cols-[1.35fr_0.85fr]">
          <article className={card}>
            <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{text.chart}</h3><span className="text-[9px] text-slate-400">{period}</span></div>
            <div className="mt-5 flex h-36 items-end gap-1.5 overflow-x-auto pb-1">
              {(data?.series ?? []).map((p) => <div key={p.label} title={`${p.label}: ${p.calls} calls · ${p.errors} errors`} className="flex h-full min-w-[7px] flex-1 items-end"><div className="w-full rounded-t-sm bg-indigo-600" style={{height:`${Math.max(3,p.calls/max*100)}%`}} /></div>)}
              {!data?.series.length ? <p className="m-auto text-[10px] text-slate-400 dark:text-slate-400">{text.noData}</p> : null}
            </div>
            <div className="flex justify-between text-[8px] text-slate-400"><span>{data?.series[0]?.label ?? ''}</span><span>{data?.series.at(-1)?.label ?? ''}</span></div>
            <div className="mt-3 flex gap-4 text-[9px]"><span className="font-bold text-emerald-700">{fmt(data?.summary.successfulCalls ?? 0)} {text.success.toLowerCase()}</span><span className="font-bold text-rose-600">{fmt(data?.summary.failedCalls ?? 0)} {text.failed.toLowerCase()}</span></div>
          </article>
          <article className={card}>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{text.providers}</h3>
            <div className="mt-3 space-y-3">{(data?.providers ?? []).length ? data!.providers.map((p) => <div key={p.provider+p.model} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800 dark:bg-slate-800"><div className="flex items-center justify-between"><strong className="text-[10px] uppercase text-slate-700 dark:text-slate-200">{p.provider}</strong><span className="text-sm font-black tabular-nums">{fmt(p.calls)}</span></div><p className="mt-1 break-all text-[9px] text-slate-500">{p.model}</p><p className="mt-2 text-[9px] text-slate-500">{fmt(p.tokens)} tokens · {p.errors} errors</p></div>) : <p className="text-[10px] text-slate-400">{text.noData}</p>}</div>
          </article>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <article className={card}>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{text.features}</h3>
            <div className="mt-3 space-y-3">{(data?.features ?? []).length ? data!.features.map((p) => <div key={p.feature}><div className="mb-1 flex justify-between text-[10px]"><span className="font-bold text-slate-700 dark:text-slate-200">{labels[p.feature]?.[sw ? 1 : 0] ?? p.feature}</span><strong>{fmt(p.calls)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-400" style={{width:`${Math.max(3,p.calls/Math.max(1,...data!.features.map(x=>x.calls))*100)}%`}} /></div></div>) : <p className="text-[10px] text-slate-400">{text.noData}</p>}</div>
          </article>
          <article className={card}>
            <div className="flex items-center justify-between"><h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{text.success} / {text.failed}</h3><CheckCircle2 className="size-4 text-emerald-600" /></div>
            <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100"><div className="bg-emerald-500" style={{width:`${data?.summary.totalCalls ? data.summary.successfulCalls/data.summary.totalCalls*100 : 0}%`}} /><div className="bg-rose-400" style={{width:`${data?.summary.totalCalls ? data.summary.failedCalls/data.summary.totalCalls*100 : 0}%`}} /></div>
            <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-emerald-50 p-3"><p className="text-[9px] font-bold text-emerald-800">{text.success}</p><p className="mt-1 text-xl font-black text-emerald-950">{fmt(data?.summary.successfulCalls ?? 0)}</p></div><div className="rounded-xl bg-rose-50 p-3"><p className="text-[9px] font-bold text-rose-800">{text.failed}</p><p className="mt-1 text-xl font-black text-rose-950">{fmt(data?.summary.failedCalls ?? 0)}</p></div></div>
            <p className="mt-3 flex items-center gap-1 text-[9px] text-slate-400"><AlertCircle className="size-3" /> Avg. latency: {data?.summary.averageLatencyMs ?? 0} ms</p>
          </article>
        </div>

        <article className={`${card} min-w-0 overflow-hidden`}>
          <div className="flex items-center justify-between"><div><h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{text.recent}</h3><p className="mt-1 text-[9px] text-slate-400">Latest requests · 25 per page</p></div><Clock3 className="size-4 text-slate-400" /></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <label className="text-[9px] font-bold text-slate-500 dark:text-slate-300">Search
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Model, feature, error or ID" className="mt-1 min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
            </label>
            <label className="text-[9px] font-bold text-slate-500 dark:text-slate-300">Provider
              <select value={providerFilter} onChange={(e) => { setProviderFilter(e.target.value); setPage(1); }} className="mt-1 min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"><option value="all">All providers</option><option value="groq">Groq</option><option value="openai">OpenAI</option></select>
            </label>
            <label className="text-[9px] font-bold text-slate-500 dark:text-slate-300">Status
              <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="mt-1 min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"><option value="all">All statuses</option><option value="success">Success</option><option value="error">Error</option></select>
            </label>
            <label className="text-[9px] font-bold text-slate-500 dark:text-slate-300">Feature
              <select value={featureFilter} onChange={(e) => { setFeatureFilter(e.target.value); setPage(1); }} className="mt-1 min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"><option value="all">All features</option><option value="generate_listing">Generate listing</option><option value="improve_title">Improve title</option><option value="improve_description">Improve description</option><option value="search_products">AI product search</option></select>
            </label>
          </div>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[680px] border-collapse text-left"><thead><tr className="border-b border-slate-200 text-[9px] dark:border-slate-700 uppercase tracking-wider text-slate-400"><th className="px-2 py-2">Time</th><th className="px-2 py-2">Provider / model</th><th className="px-2 py-2">Feature</th><th className="px-2 py-2">Status</th><th className="px-2 py-2 text-right">Tokens / latency</th></tr></thead><tbody>{(data?.recent ?? []).map((r) => <tr key={r.id} className="border-b border-slate-100 last:border-0 dark:border-slate-700"><td className="whitespace-nowrap px-2 py-2.5 text-[9px] text-slate-500 dark:text-slate-300">{new Date(r.createdAt).toLocaleString(sw?'sw-TZ':'en-TZ',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</td><td className="px-2 py-2.5"><p className="text-[10px] font-extrabold uppercase text-slate-700 dark:text-slate-200">{r.provider}</p><p className="max-w-[180px] truncate text-[8px] text-slate-400">{r.model}</p></td><td className="px-2 py-2.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">{labels[r.feature]?.[sw?1:0] ?? r.feature}</td><td className="px-2 py-2.5"><span className={`rounded-full px-2 py-1 text-[8px] font-black uppercase ${r.status==='success'?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700'}`}>{r.status}</span>{r.errorCode ? <p className="mt-1 text-[8px] text-rose-600">{r.errorCode}</p> : null}</td><td className="whitespace-nowrap px-2 py-2.5 text-right text-[9px] tabular-nums text-slate-600 dark:text-slate-300">{fmt(r.totalTokens)} tokens · {r.latencyMs} ms<details className="mt-1 text-left"><summary className="cursor-pointer text-[8px] font-bold text-indigo-600 dark:text-cyan-300">Details</summary><p className="mt-1 text-[8px] text-slate-500 dark:text-slate-300">Input: {fmt(r.inputTokens)} · Output: {fmt(r.outputTokens)}</p><p className="break-all text-[8px] text-slate-400">ID: {r.id}</p>{r.errorCode ? <p className="text-[8px] text-rose-500">Error: {r.errorCode}</p> : null}</details></td></tr>)}</tbody></table>{!data?.recent.length ? <p className="py-6 text-center text-[10px] text-slate-400">{text.noData}</p> : null}</div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
            <p className="text-[9px] text-slate-500 dark:text-slate-400">Showing {data?.recent.length ?? 0} of {fmt(data?.recentPage.totalCount ?? 0)} requests · Page {data?.recentPage.page ?? page} of {data?.recentPage.totalPages ?? 1}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((v) => Math.max(1, v - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-[9px] font-bold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300">Previous</button>
              <button type="button" disabled={page >= (data?.recentPage.totalPages ?? 1) || loading} onClick={() => setPage((v) => v + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-[9px] font-bold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300">Next</button>
            </div>
          </div>
        </article>
        {loading && !data ? <p role="status" className="text-[10px] text-slate-400">{sw?'Inapakia takwimu za AI…':'Loading AI analytics…'}</p> : null}
      </div>
    </section>
  );
}
