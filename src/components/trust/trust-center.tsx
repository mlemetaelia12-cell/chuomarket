'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { BadgeCheck, BookOpenCheck, GraduationCap, ShieldAlert, ShieldCheck } from 'lucide-react';

type Seller = { username: string; university: string | null; verifiedAt: string | null };
type Request = { status: string; requestNote: string | null; reviewedAt: string | null } | null;

export function TrustCenter() {
  const locale = useLocale();
  const sw = locale === 'sw';
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [ownRequest, setOwnRequest] = useState<Request>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/trust', { cache: 'no-store' });
      if (!response.ok) throw new Error('load_failed');
      const data = await response.json() as { verifiedSellers: Seller[]; ownRequest: Request };
      setSellers(data.verifiedSellers); setOwnRequest(data.ownRequest);
    } catch { setError(sw ? 'Imeshindikana kupakia taarifa.' : 'Could not load trust information.'); }
  }, [sw]);

  useEffect(() => { void load(); }, [load]);

  async function requestVerification() {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/trust', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ note }) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || 'request_failed');
      setNotice(sw ? 'Ombi lako limetumwa kwa ukaguzi.' : 'Your request has been sent for review.');
      await load();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : (sw ? 'Imeshindikana kutuma ombi.' : 'Could not submit request.')); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-3 pb-28 pt-3 sm:px-5 sm:pt-5">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#101D3A] p-5 text-white shadow-xl sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-cyan-200"><ShieldCheck className="size-4" />CHUOBASKET · TRUST & SAFETY</p>
        <h1 className="mt-3 text-2xl font-black sm:text-3xl">{sw ? 'Biashara salama chuoni' : 'Safer campus trading'}</h1>
        <p className="mt-2 max-w-2xl text-xs leading-5 text-white/65 sm:text-sm">{sw ? 'Jifunze kujilinda, tambua wauzaji waliothibitishwa na ripoti jambo linalotia shaka.' : 'Learn how to protect yourself, discover verified sellers and report suspicious activity.'}</p>
      </header>

      <section className="grid gap-3 md:grid-cols-2">
        <article className="rounded-[22px] border border-emerald-100 bg-white p-4 shadow-sm sm:p-5"><span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><BadgeCheck className="size-5" /></span><h2 className="mt-3 text-sm font-black text-slate-900">{sw ? 'Verified Sellers' : 'Verified sellers'}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{sw ? 'Wauzaji ambao maelezo yao yamekaguliwa na timu ya ChuoBasket. Alama hii si dhamana ya bidhaa au malipo.' : 'Sellers whose details have been reviewed by ChuoBasket. Verification is not a guarantee of an item or payment.'}</p><div className="mt-4 space-y-2">{sellers.length ? sellers.map((seller) => <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/70 px-3 py-2" key={seller.username}><span className="min-w-0"><span className="block truncate text-xs font-extrabold text-slate-900">@{seller.username}</span><span className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-500"><GraduationCap className="size-3" />{seller.university || (sw ? 'Mwanafunzi' : 'Student')}</span></span><BadgeCheck className="size-5 shrink-0 text-emerald-600" /></div>) : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">{sw ? 'Bado hakuna verified sellers.' : 'No verified sellers yet.'}</p>}</div></article>
        <article className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldAlert className="size-5" /></span><h2 className="mt-3 text-sm font-black text-slate-900">{sw ? 'Tahadhari za utapeli' : 'Scam warnings'}</h2><ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600"><li>• {sw ? 'Usitume malipo kabla hujaona au kukagua bidhaa.' : 'Never pay before you inspect the item.'}</li><li>• {sw ? 'Usishiriki password au OTP na mtu yeyote.' : 'Never share your password or one-time codes.'}</li><li>• {sw ? 'Kutana sehemu yenye watu wengi ndani au karibu na chuo.' : 'Meet in a busy public place on or near campus.'}</li><li>• {sw ? 'Epuka link za malipo zisizojulikana.' : 'Avoid unfamiliar payment links.'}</li></ul></article>
      </section>

      <section className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpenCheck className="size-5" /></span><div><h2 className="text-sm font-black text-slate-900">{sw ? 'Mwongozo wa biashara salama' : 'Safe trading guide'}</h2><p className="mt-1 text-[10px] text-slate-500">{sw ? 'Fuata hatua hizi kila unapofanya biashara.' : 'Follow these steps each time you trade.'}</p></div></div><div className="mt-4 grid gap-2 sm:grid-cols-3">{(sw ? [['1','Wasiliana ndani ya app','Tumia chat ya ChuoBasket ili mazungumzo yabaki kwenye akaunti yako.'],['2','Kagua bidhaa','Hakikisha hali, ubora na vifaa kabla ya kulipa.'],['3','Hifadhi ushahidi','Usifute risiti au mawasiliano muhimu.']] : [['1','Keep the chat in-app','Use ChuoBasket messages so the discussion stays with your account.'],['2','Inspect the item','Check its condition and accessories before paying.'],['3','Keep records','Save receipts and important communication.']]).map(([number,title,description]) => <div className="rounded-xl bg-slate-50 p-3" key={number}><span className="flex size-7 items-center justify-center rounded-lg bg-[#102D5B] text-xs font-black text-white">{number}</span><h3 className="mt-2 text-xs font-extrabold text-slate-900">{title}</h3><p className="mt-1 text-[10px] leading-4 text-slate-500">{description}</p></div>)}</div></section>

      <section className="rounded-[22px] border border-blue-100 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-sm font-black text-slate-900">{sw ? 'Omba kuthibitishwa kama muuzaji' : 'Request seller verification'}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{sw ? 'Eleza kwa kifupi chuo chako na namna unavyoweza kuthibitisha utambulisho wako. Timu ya admin itakagua ombi lako.' : 'Briefly explain your campus affiliation and how you can verify your identity. An admin will review your request.'}</p>{ownRequest && <p className={`mt-3 rounded-xl px-3 py-2 text-xs font-bold ${ownRequest.status === 'verified' ? 'bg-emerald-50 text-emerald-700' : ownRequest.status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>{sw ? 'Hali ya ombi: ' : 'Request status: '}{ownRequest.status}</p>}{error && <p className="mt-3 text-xs text-rose-700" role="alert">{error}</p>}{notice && <p className="mt-3 text-xs text-emerald-700" role="status">{notice}</p>}<textarea className="mt-3 min-h-20 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-400 focus:bg-white" maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder={sw ? 'Maelezo ya ziada (si lazima)…' : 'Additional details (optional)…'} value={note} /><button className="mt-3 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-blue-700 disabled:opacity-50" disabled={busy || ownRequest?.status === 'verified'} onClick={() => void requestVerification()} type="button">{busy ? (sw ? 'Inatuma…' : 'Submitting…') : (sw ? 'Tuma ombi' : 'Submit request')}</button></section>
      <section className="rounded-[22px] border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-pink-50 p-4 shadow-sm sm:p-5">
        <h2 className="text-sm font-black text-slate-900">{sw ? 'Msaada na sera za ChuoBasket' : 'ChuoBasket help and policies'}</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">{sw ? 'Pata majibu ya maswali, soma haki zako na elewa namna taarifa zako zinavyotumika.' : 'Find guidance, review your rights and understand how your information is handled.'}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Link className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-extrabold text-slate-800 transition hover:border-pink-300 hover:text-pink-700" href="/help">{sw ? 'Kituo cha msaada' : 'Help centre'}</Link>
          <Link className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-extrabold text-slate-800 transition hover:border-blue-300 hover:text-blue-700" href="/terms">{sw ? 'Masharti ya huduma' : 'Terms of Service'}</Link>
          <Link className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-extrabold text-slate-800 transition hover:border-violet-300 hover:text-violet-700" href="/privacy">{sw ? 'Sera ya faragha' : 'Privacy Policy'}</Link>
        </div>
      </section>
    </main>
  );
}
