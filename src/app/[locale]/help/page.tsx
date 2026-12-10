import type { Metadata } from 'next';
import { BookOpenCheck, Building2, FileText, Headset, Info, Mail, MessageCircle, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { getLocale } from 'next-intl/server';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const sw = locale === 'sw';
  const title = sw ? 'Kituo cha Msaada cha ChuoBasket' : 'ChuoBasket Help Centre';
  const description = sw
    ? 'Pata msaada wa ChuoBasket, maelekezo ya usalama na mawasiliano rasmi ya Brell Company.'
    : 'Get ChuoBasket support, safe-trading guidance and official Brell Company contact details.';

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/help`,
      languages: { en: '/en/help', sw: '/sw/help' },
    },
    openGraph: {
      type: 'website',
      siteName: 'ChuoBasket',
      title,
      description,
      url: `/${locale}/help`,
    },
  };
}

export default async function HelpPage() {
  const locale = await getLocale();
  const sw = locale === 'sw';
  const items = [
    {
      href: '/trust',
      icon: ShieldCheck,
      title: sw ? 'Usalama na ulinzi' : 'Safety & trust',
      description: sw ? 'Ripoti utapeli, soma mwongozo wa biashara salama na angalia wauzaji waliothibitishwa.' : 'Report scams, read safe-trading guidance and view verified sellers.',
      tone: 'from-emerald-500 to-teal-700',
    },
    {
      href: '/messages',
      icon: MessageCircle,
      title: sw ? 'Msaada wa ujumbe' : 'Messaging help',
      description: sw ? 'Jifunze kutumia mazungumzo, picha, kushiriki bidhaa na alama za kusomwa.' : 'Get help with chats, photos, product sharing and read receipts.',
      tone: 'from-violet-500 to-indigo-700',
    },
    {
      href: '/community',
      icon: BookOpenCheck,
      title: sw ? 'Community na PDF' : 'Community and PDFs',
      description: sw ? 'Pata notes, past papers na machapisho ya wanafunzi.' : 'Find student notes, past papers and community posts.',
      tone: 'from-cyan-500 to-blue-700',
    },
    {
      href: '/',
      icon: ShoppingBag,
      title: sw ? 'Bidhaa na wauzaji' : 'Products and sellers',
      description: sw ? 'Jinsi ya kuwasiliana na muuzaji na kukagua bidhaa kabla ya kulipa.' : 'How to contact a seller and inspect an item before paying.',
      tone: 'from-amber-500 to-orange-700',
    },
    {
      href: '/terms',
      icon: FileText,
      title: sw ? 'Masharti ya huduma' : 'Terms of Service',
      description: sw ? 'Soma masharti yanayoongoza akaunti, matangazo na matumizi ya app.' : 'Review the rules for accounts, listings and app usage.',
      tone: 'from-slate-600 to-slate-900',
    },
    {
      href: '/privacy',
      icon: Headset,
      title: sw ? 'Faragha na data' : 'Privacy and data',
      description: sw ? 'Fahamu data tunazokusanya na namna ya kuomba taarifa zako.' : 'Understand the data we process and how to make a privacy request.',
      tone: 'from-pink-500 to-rose-700',
    },
    {
      href: '/delete-account',
      icon: Trash2,
      title: sw ? 'Futa akaunti na data' : 'Delete account and data',
      description: sw ? 'Anzisha ufutaji wa akaunti yako na maudhui yanayohusiana nayo. Baadhi ya rekodi za miamala zinaweza kuhifadhiwa bila utambulisho wako pale sheria inapohitaji.' : 'Start deleting your account and linked content. Some transaction records may be retained without your account identity where legally required.',
      tone: 'from-rose-500 to-red-700',
    },
    {
      href: '/about',
      icon: Info,
      title: sw ? 'Kuhusu ChuoBasket' : 'About ChuoBasket',
      description: sw ? 'Fahamu jukwaa, kampuni inayoliendesha na huduma zake.' : 'Learn about the platform, its company and student services.',
      tone: 'from-fuchsia-500 to-purple-700',
    },
  ];

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-3 pb-28 pt-3 sm:px-5 sm:pt-5">
      <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0d214c] via-[#28458a] to-[#9b347e] p-6 text-white shadow-xl sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-cyan-300/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-60 rounded-full bg-pink-400/25 blur-3xl" />
        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-pink-200">CHUOBASKET · HELP CENTRE</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{sw ? 'Tunaweza kukusaidia nini?' : 'How can we help?'}</h1>
        <p className="mt-3 max-w-2xl text-xs leading-6 text-white/75 sm:text-sm">{sw ? 'Pata mwongozo wa kutumia ChuoBasket, kulinda akaunti yako na kufanya biashara salama ndani ya jamii ya vyuo.' : 'Find guidance for using ChuoBasket, protecting your account and trading safely across campus communities.'}</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link className="group flex min-h-40 flex-col rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg" href={item.href} key={item.href}>
              <span className={`flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br ${item.tone} text-white shadow-md`}><Icon className="size-5" /></span>
              <h2 className="mt-4 text-sm font-black text-slate-900">{item.title}</h2>
              <p className="mt-1.5 text-xs leading-5 text-slate-500">{item.description}</p>
              <span className="mt-auto pt-3 text-[10px] font-extrabold text-violet-700">{sw ? 'Fungua mwongozo →' : 'Open guide →'}</span>
            </Link>
          );
        })}
      </section>

      <section className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
            <Building2 className="size-5" />
          </span>
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-violet-700">
              {sw ? 'MAWASILIANO RASMI' : 'OFFICIAL COMPANY CONTACT'}
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              {sw ? 'Brell Company' : 'Brell Company'}
            </h2>
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-600">
          {sw
            ? 'ChuoBasket inatengenezwa na kuendeshwa na Brell Company. Kwa msaada, maswali ya akaunti, taarifa au maombi ya faragha, tumia mawasiliano rasmi hapa chini.'
            : 'ChuoBasket is developed and operated by Brell Company. For support, account questions, reports or privacy requests, use the official contacts below.'}
        </p>
        <p className="mt-3 text-xs font-bold text-slate-800">
          {sw ? 'CEO na Mwanzilishi:' : 'CEO & Founder:'} Elijah Bernard Mlemeta
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 transition hover:border-violet-300 hover:bg-violet-50"
            href="mailto:buildwebtz@gmail.com"
          >
            <Mail className="size-4" />
            buildwebtz@gmail.com
          </a>
          <a
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#128C7E] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0e796d]"
            href="https://wa.me/255784452159"
            rel="noopener noreferrer"
            target="_blank"
          >
            <MessageCircle className="size-4" />
            WhatsApp +255 784 452 159
          </a>
        </div>
      </section>

      <aside className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">
        <p className="font-extrabold">{sw ? 'Dharura ya usalama?' : 'Immediate safety concern?'}</p>
        <p className="mt-1">{sw ? 'Usitume pesa au OTP. Sitisha mawasiliano, hifadhi ushahidi na tumia kitufe cha kuripoti kwenye bidhaa, post au eneo husika.' : 'Do not send money or one-time codes. Stop the interaction, keep evidence and use the report control on the relevant listing, post or screen.'}</p>
      </aside>
    </main>
  );
}
