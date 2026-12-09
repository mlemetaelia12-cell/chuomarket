'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import Image from 'next/image';
import { ArrowLeft, LoaderCircle, MessageCircle, PackageSearch, RotateCcw, X } from 'lucide-react';

type Row = {
  id:string; requestId:string; requestTitle:string; requestStatus:string; preferredLocation:string;
  offeredPriceTsh:number; condition:string; sellerLocation:string; details:string; status:string;
  createdAt:string; buyerUsername:string; conversationId:string|null; photoUrls:string[];
};

export function MyWantedOffers() {
  const sw=useLocale()==='sw';
  const [rows,setRows]=useState<Row[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');

  const load=useCallback(async()=>{
    try{
      const response=await fetch('/api/wanted/offers/mine',{cache:'no-store'});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'load_failed');
      setRows(data.offers||[]);
      setError('');
    }catch{setError(sw?'Imeshindikana kupakia ofa zako.':'Could not load your offers.');}
    finally{setLoading(false);}
  },[sw]);

  useEffect(()=>{void load();},[load]);

  async function withdraw(id:string){
    setBusy(id);setError('');
    try{
      const offer=rows.find(row=>row.id===id);
      if(!offer)throw new Error('offer_not_found');
      const response=await fetch(`/api/wanted/${offer.requestId}/offers/${id}`,{
        method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({action:'withdraw'})
      });
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'withdraw_failed');
      await load();
    }catch(e){setError(e instanceof Error?e.message:'Could not withdraw this offer.');}
    finally{setBusy('');}
  }

  return <main className="mx-auto max-w-4xl space-y-4 px-4 pb-28 pt-4 sm:px-6">
    <Link href="/wanted" className="inline-flex items-center gap-2 text-xs font-bold text-slate-600"><ArrowLeft className="size-4"/>{sw?'Rudi Wanted Products':'Back to Wanted Products'}</Link>
    <header className="rounded-[24px] bg-gradient-to-br from-[#071b36] via-[#123b70] to-[#0b766d] p-5 text-white">
      <p className="text-[10px] font-black uppercase tracking-[.18em] text-cyan-200">CHUOBASKET</p>
      <h1 className="mt-2 text-2xl font-black">{sw?'Ofa zangu':'My offers'}</h1>
      <p className="mt-1 text-xs text-white/75">{sw?'Fuatilia ofa ulizotuma kwa maombi ya wanunuzi.':'Track the offers you have sent to buyer requests.'}</p>
    </header>
    {error&&<p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
    {loading?<div className="h-40 animate-pulse rounded-2xl bg-slate-100"/>:rows.length?<div className="space-y-3">{rows.map(row=><article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><Link href={`/wanted/${row.requestId}`} className="text-sm font-black text-slate-900 hover:text-blue-700">{row.requestTitle}</Link><p className="mt-1 text-[10px] text-slate-500">{sw?'Kwa':'For'} @{row.buyerUsername} · {row.preferredLocation}</p></div>
        <div className="text-right"><p className="text-base font-black text-emerald-700">TSh {row.offeredPriceTsh.toLocaleString('en-TZ')}</p><span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase ${row.status==='accepted'?'bg-emerald-50 text-emerald-700':row.status==='pending'?'bg-amber-50 text-amber-700':'bg-slate-100 text-slate-500'}`}>{row.status}</span></div>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-600">{row.details}</p>{row.photoUrls?.length>0&&<div className="mt-2 flex flex-wrap gap-2">{row.photoUrls.map(url=><a key={url} href={url} target="_blank" rel="noreferrer" className="relative size-16 overflow-hidden rounded-lg border border-slate-200"><Image src={url} alt="Offer photo" fill unoptimized className="object-cover"/></a>)}</div>}
      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        <Link href={`/wanted/${row.requestId}`} className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-700">{sw?'Angalia ombi':'View request'}</Link>
        {row.status==='accepted'&&row.conversationId&&<Link href={`/messages/${row.conversationId}`} className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-[10px] font-bold text-white"><MessageCircle className="size-3"/>{sw?'Fungua Chat':'Open Chat'}</Link>}
        {row.status==='pending'&&<button disabled={busy===row.id} onClick={()=>void withdraw(row.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-[10px] font-bold text-rose-700 disabled:opacity-50">{busy===row.id?<LoaderCircle className="size-3 animate-spin"/>:<X className="size-3"/>}{sw?'Ondoa ofa':'Withdraw offer'}</button>}
      </div>
    </article>)}</div>:<div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><PackageSearch className="mx-auto size-8 text-slate-300"/><h2 className="mt-3 text-sm font-black text-slate-800">{sw?'Bado hujatuma ofa':'You have not sent any offers yet'}</h2><p className="mt-1 text-xs text-slate-500">{sw?'Tafuta maombi na utume ofa inayofaa.':'Browse wanted requests and send an offer.'}</p><Link href="/wanted" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-700"><RotateCcw className="size-3"/>{sw?'Tafuta maombi':'Browse requests'}</Link></div>}
  </main>;
}
