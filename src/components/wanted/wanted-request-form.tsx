'use client';
import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useLocale } from 'next-intl';
import { useRouter, Link } from '@/i18n/navigation';
import { ArrowLeft, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { uploadWantedImages } from '@/components/wanted/upload-wanted-images';

export function WantedRequestForm() {
  const sw=useLocale()==='sw'; const router=useRouter();
  const [title,setTitle]=useState(''); const [category,setCategory]=useState('other');
  const [description,setDescription]=useState(''); const [min,setMin]=useState('');
  const [max,setMax]=useState(''); const [location,setLocation]=useState('');
  const [condition,setCondition]=useState('any'); const [deadline,setDeadline]=useState('');
  const [images,setImages]=useState<string[]>([]); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const field='h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';

  async function addImages(files:FileList|null) {
    if(!files?.length)return;
    if(images.length+files.length>3){setError(sw?'Unaweza kuweka picha zisizozidi 3.':'You can add up to 3 photos.');return;}
    setBusy(true);setError('');
    try{const uploaded=await uploadWantedImages(Array.from(files));setImages(current=>[...current,...uploaded]);}
    catch(e){setError(e instanceof Error?e.message:'Image upload failed.');}
    finally{setBusy(false);}
  }
  async function submit(e:FormEvent) {
    e.preventDefault();setBusy(true);setError('');
    try{
      const deadlineAt=deadline?new Date(deadline+'T23:59:59').toISOString():null;
      const response=await fetch('/api/wanted',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
        title,category,description,minBudgetTsh:min?Number(min):null,maxBudgetTsh:max?Number(max):null,
        preferredLocation:location,condition,deadlineAt,photoUrls:images
      })});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'save_failed');
      router.push('/wanted/'+data.id);
    }catch(e){setError(e instanceof Error?e.message:'Could not save request.');}
    finally{setBusy(false);}
  }
  return <main className="mx-auto max-w-2xl space-y-4 px-4 pb-28 pt-3 sm:px-6">
    <Link href="/wanted" className="inline-flex items-center gap-2 text-xs font-bold text-slate-600"><ArrowLeft className="size-4"/>{sw?'Rudi kwenye Wanted Products':'Back to Wanted Products'}</Link>
    <header><p className="text-[10px] font-black uppercase tracking-[.18em] text-blue-700">WANTED PRODUCTS</p><h1 className="mt-1 text-2xl font-black text-slate-950">{sw?'Weka ombi la bidhaa':'Post a wanted product'}</h1><p className="mt-2 text-xs leading-5 text-slate-500">{sw?'Username, chuo na eneo lako pekee vitaonekana kwa wauzaji. Simu na barua pepe vitabaki siri.':'Sellers see only your username, university and preferred location. Phone and email stay private.'}</p></header>
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <label className="block space-y-1.5"><span className="text-xs font-bold">{sw?'Jina la bidhaa':'Product name'}</span><input required minLength={2} maxLength={140} className={field} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Dell Core i5 laptop"/></label>
      <label className="block space-y-1.5"><span className="text-xs font-bold">{sw?'Aina':'Category'}</span><select className={field} value={category} onChange={e=>setCategory(e.target.value)}><option value="books">{sw?'Vitabu':'Books'}</option><option value="electronics">{sw?'Elektroniki':'Electronics'}</option><option value="clothes">{sw?'Nguo':'Clothes'}</option><option value="utensils">{sw?'Vifaa vya nyumbani':'Utensils'}</option><option value="other">{sw?'Nyingine':'Other'}</option></select></label>
      <label className="block space-y-1.5"><span className="text-xs font-bold">{sw?'Maelezo':'Description'}</span><textarea required minLength={10} maxLength={1500} rows={4} className="w-full rounded-xl border border-slate-200 p-3 text-sm" value={description} onChange={e=>setDescription(e.target.value)} placeholder={sw?'Eleza unachohitaji na sifa zake…':'Describe what you need…'}/></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5"><span className="block text-xs font-bold">{sw?'Bajeti ya chini (TSh)':'Minimum budget (TSh)'}</span><input type="number" min="0" max="1000000000" className={field} value={min} onChange={e=>setMin(e.target.value)}/></label><label className="space-y-1.5"><span className="block text-xs font-bold">{sw?'Bajeti ya juu (TSh)':'Maximum budget (TSh)'}</span><input type="number" min="1" max="1000000000" className={field} value={max} onChange={e=>setMax(e.target.value)}/></label></div>
      <label className="block space-y-1.5"><span className="text-xs font-bold">{sw?'Eneo unalopendelea':'Preferred location'}</span><input required minLength={2} maxLength={180} className={field} value={location} onChange={e=>setLocation(e.target.value)} placeholder={sw?'Mfano: Arusha, MWECAU':'e.g. Arusha, MWECAU'}/></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5"><span className="block text-xs font-bold">{sw?'Hali ya bidhaa':'Preferred condition'}</span><select className={field} value={condition} onChange={e=>setCondition(e.target.value)}><option value="any">{sw?'Yoyote':'Any'}</option><option value="new">{sw?'Mpya':'New'}</option><option value="like_new">{sw?'Kama mpya':'Like new'}</option><option value="used">{sw?'Iliyotumika':'Used'}</option><option value="refurbished">Refurbished</option></select></label><label className="space-y-1.5"><span className="block text-xs font-bold">{sw?'Tarehe ya mwisho (hiari)':'Deadline (optional)'}</span><input type="date" min={new Date().toISOString().slice(0,10)} className={field} value={deadline} onChange={e=>setDeadline(e.target.value)}/></label></div>
      <section className="space-y-2"><div><p className="text-xs font-bold text-slate-700">{sw?'Picha za kumbukumbu (hiari)':'Reference photos (optional)'}</p><p className="mt-1 text-[10px] text-slate-500">{sw?'Hadi picha 3.':'Up to 3 photos to help sellers identify the item.'}</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-bold text-slate-600"><ImagePlus className="size-4"/>{sw?'Ongeza picha':'Add photos'}<input hidden type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||images.length>=3} onChange={e=>{void addImages(e.target.files);e.currentTarget.value='';}}/></label><div className="flex flex-wrap gap-2">{images.map(url=><div key={url} className="relative size-20 overflow-hidden rounded-xl border border-slate-200"><Image src={url} alt="Wanted product reference" fill unoptimized className="object-cover"/><button type="button" onClick={()=>setImages(current=>current.filter(x=>x!==url))} className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"><X className="size-3"/></button></div>)}</div></section>
      {error&&<p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
      <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-black text-white disabled:opacity-50">{busy?<LoaderCircle className="size-4 animate-spin"/>:null}{sw?'Chapisha ombi':'Publish request'}</button>
    </form>
  </main>;
}
