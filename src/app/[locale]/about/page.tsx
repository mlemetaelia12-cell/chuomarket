import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://chuobasket.vercel.app/#organization',
  name: 'Brell Company',
  url: 'https://chuobasket.vercel.app',
  logo: 'https://chuobasket.vercel.app/icons/chuobasket-pwa-20261209.png',
  founder: {
    '@type': 'Person',
    name: 'Elijah Bernard Mlemeta',
    jobTitle: 'CEO & Founder',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: 'buildwebtz@gmail.com',
    telephone: '+255784452159',
    availableLanguage: ['English', 'Swahili'],
    url: 'https://wa.me/255784452159',
  },
};

const faqs = [
  {
    question: 'What is ChuoBasket?',
    answer:
      'ChuoBasket is a Tanzania-focused multi-university student marketplace and campus community platform. It helps students discover and list products, connect with sellers, find student services and access campus resources.',
  },
  {
    question: 'Who can use ChuoBasket?',
    answer:
      'ChuoBasket is designed for university and campus communities in Tanzania. Users can browse public listings and create an account to use account-based marketplace features.',
  },
  {
    question: 'How does the Founding 100 offer work?',
    answer:
      'The first 100 eligible ordinary marketplace accounts can publish up to five product listings free in total. Any lifetime free listing used before the campaign counts toward the five. Once the offer is used, normal seller plans apply. Accounts outside the first 100 keep the standard one lifetime free listing.',
  },
  {
    question: 'Does ChuoBasket hold buyer and seller money?',
    answer:
      'No. ChuoBasket connects buyers and sellers but does not hold funds, provide escrow or guarantee direct transactions arranged between users. Users should inspect items and agree on safe payment arrangements directly.',
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const sw = locale === 'sw';
  const title = sw
    ? 'Kuhusu ChuoBasket — Soko la Wanafunzi Tanzania'
    : 'About ChuoBasket — Tanzania Student Marketplace';
  const description = sw
    ? 'Fahamu ChuoBasket, soko la wanafunzi wa vyuo mbalimbali Tanzania linaloendeshwa na Brell Company, pamoja na huduma, ofa na mawasiliano rasmi.'
    : 'Learn about ChuoBasket, a multi-university student marketplace and campus community platform in Tanzania, operated by Brell Company.';
  return {
    title,
    description,
    keywords: [
      'About ChuoBasket',
      'ChuoBasket Tanzania',
      'Brell Company',
      'student marketplace',
      'university marketplace Tanzania',
    ],
    alternates: {
      canonical: `/${locale}/about`,
      languages: { en: '/en/about', sw: '/sw/about' },
    },
    openGraph: {
      type: 'website',
      siteName: 'ChuoBasket',
      title,
      description,
      url: `/${locale}/about`,
      images: [
        {
          url: '/icons/chuobasket-pwa-20261209.png',
          width: 512,
          height: 512,
          alt: 'ChuoBasket logo',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/icons/chuobasket-pwa-20261209.png'],
    },
  };
}

export default async function AboutPage() {
  const locale = await getLocale();
  const sw = locale === 'sw';
  const faqsSw = [
    {
      question: 'ChuoBasket ni nini?',
      answer:
        'ChuoBasket ni soko na jukwaa la jamii ya wanafunzi wa vyuo mbalimbali Tanzania. Linawawezesha wanafunzi kutafuta na kutangaza bidhaa, kuwasiliana na wauzaji, kupata huduma za wanafunzi na kufikia taarifa za chuoni.',
    },
    {
      question: 'Nani anaweza kutumia ChuoBasket?',
      answer:
        'ChuoBasket imeundwa kwa ajili ya jamii za vyuo na wanafunzi wa elimu ya juu Tanzania. Wageni wanaweza kuvinjari matangazo ya umma, na akaunti inahitajika kwa huduma zinazohusisha mtumiaji.',
    },
    {
      question: 'Ofa ya 100 wa Kwanza inafanyaje kazi?',
      answer:
        'Akaunti 100 za kwanza za kawaida zinazostahili zinaweza kuchapisha hadi bidhaa tano bure kwa jumla. Tangazo la bure lililotumika kabla ya kampeni linahesabiwa ndani ya matano hayo. Ofa ikiisha kutumika, mipango ya kawaida ya wauzaji itatumika. Akaunti zilizo nje ya kundi hilo zinabaki na tangazo moja la bure kwa maisha yote.',
    },
    {
      question: 'Je, ChuoBasket inashikilia fedha za mnunuzi na muuzaji?',
      answer:
        'Hapana. ChuoBasket huwaunganisha wanunuzi na wauzaji lakini haishikilii fedha, haitoi escrow wala haihakikishi miamala ya moja kwa moja inayopangwa na watumiaji. Kagua bidhaa na kubaliana njia salama ya malipo moja kwa moja.',
    },
  ];
  const localizedFaqs = sw ? faqsSw : faqs;

  const webPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: sw ? 'Kuhusu ChuoBasket' : 'About ChuoBasket',
    url: `https://chuobasket.vercel.app/${locale}/about`,
    about: { '@id': 'https://chuobasket.vercel.app/#organization' },
    isPartOf: {
      '@type': 'WebSite',
      name: 'ChuoBasket',
      url: 'https://chuobasket.vercel.app',
    },
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: localizedFaqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };

  return (
    <main className="mx-auto max-w-5xl space-y-7 px-3 pb-28 pt-3 text-slate-900 sm:px-5 sm:pt-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#102149] via-[#294986] to-[#963878] p-6 text-white shadow-xl sm:p-9">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-pink-200">BRELL COMPANY · CHUOBASKET™</p>
        <h1 className="mt-3 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
          {sw ? 'Soko la wanafunzi, limeunganishwa sehemu moja.' : 'A student marketplace, connected in one place.'}
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-white/80">
          {sw
            ? 'ChuoBasket ni jukwaa linalolenga jamii za vyuo mbalimbali Tanzania. Linasaidia wanafunzi kununua na kuuza bidhaa, kugundua huduma za wanafunzi, kuwasiliana na wauzaji na kupata rasilimali za chuoni.'
            : 'ChuoBasket is a Tanzania-focused multi-university marketplace and campus community platform. It helps students buy and sell products, discover student services, connect with sellers and find useful campus resources.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="inline-flex min-h-10 items-center rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#14264B] shadow-lg transition hover:-translate-y-0.5" href="/">
            {sw ? 'Tembelea soko' : 'Explore marketplace'}
          </Link>
          <Link className="inline-flex min-h-10 items-center rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/15" href="/help">
            {sw ? 'Kituo cha msaada' : 'Help Centre'}
          </Link>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: sw ? 'Soko la bidhaa' : 'Student marketplace',
            body: sw ? 'Tafuta na tangaza bidhaa katika jamii za vyuo mbalimbali, kwa bei na maelezo ya muuzaji.' : 'Discover and publish product listings across university communities, with item details and seller information.',
          },
          {
            title: sw ? 'Chat na uaminifu' : 'Chat and seller trust',
            body: sw ? 'Wasiliana na wauzaji, shiriki bidhaa kwenye chat, angalia wasifu, tathmini na taarifa za uthibitishaji.' : 'Contact sellers, share products in chat, and review seller profiles, ratings and verification information.',
          },
          {
            title: sw ? 'Jamii na rasilimali' : 'Community resources',
            body: sw ? 'Pata notes, past papers, machapisho ya jamii na sehemu ya vitu vilivyopotea au kuonekana.' : 'Find notes, past papers, community posts and lost-and-found information.',
          },
          {
            title: sw ? 'Huduma na makazi' : 'Services and accommodation',
            body: sw ? 'Gundua huduma za wanafunzi, vyumba na fursa za kupata roommate karibu na vyuo.' : 'Discover student services, room listings and roommate opportunities near campuses.',
          },
          {
            title: sw ? 'Taarifa za chuoni' : 'Campus updates',
            body: sw ? 'Fuatilia matangazo na taarifa zinazohusu jamii ya chuo.' : 'Keep up with notices and updates relevant to campus communities.',
          },
          {
            title: sw ? 'Usalama wa biashara' : 'Safer trading',
            body: sw ? 'Tumia zana za kuripoti, kagua bidhaa kabla ya kulipa na kutana sehemu ya wazi yenye watu.' : 'Use reporting tools, inspect items before paying and meet in a busy public place.',
          },
        ].map((feature) => (
          <article className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm" key={feature.title}>
            <h2 className="text-sm font-black text-slate-950">{feature.title}</h2>
            <p className="mt-2 text-xs leading-6 text-slate-600">{feature.body}</p>
          </article>
        ))}
      </section>

      <section className="rounded-[24px] border border-amber-200 bg-amber-50 p-5 sm:p-6">
        <p className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-800">
          {sw ? 'OFa YA UZINDUZI' : 'FOUNDING 100 LAUNCH OFFER'}
        </p>
        <h2 className="mt-2 text-xl font-black text-slate-950">
          {sw ? 'Bidhaa tano bure kwa akaunti 100 za kwanza zinazostahili' : 'Five free product listings for the first 100 eligible accounts'}
        </h2>
        <p className="mt-2 text-xs leading-6 text-slate-700">
          {sw
            ? 'Akaunti 100 za kwanza za kawaida zisizopigwa marufuku zinaweza kuchapisha bidhaa hadi tano bure kwa jumla. Kama tayari umetumia tangazo lako la kawaida la bure, litahesabiwa kama moja ya matano. Baada ya haki hizo tano kutumika, utahitaji kuchagua mpango wa muuzaji. Akaunti zilizo nje ya kundi la kwanza zinapata utaratibu wa kawaida wa tangazo moja la bure kwa maisha yote, kisha mpango wa muuzaji.'
            : 'The first 100 eligible ordinary accounts that are not banned can publish up to five product listings free in total. If you already used the standard free listing, it counts as one of the five. After the five free credits are used, choose a seller plan to continue. Accounts outside the first 100 keep the standard one lifetime free listing, then use a seller plan.'}
        </p>
        <p className="mt-2 text-[10px] leading-5 text-slate-600">
          {sw
            ? 'Mipango ya wauzaji, Featured na Boost vinaendelea kwa bei na masharti yake ya kawaida.'
            : 'Seller subscriptions, Featured and Boost remain available under their existing prices and terms.'}
        </p>
      </section>

      <section className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-black text-slate-950">{sw ? 'Maswali yanayoulizwa mara kwa mara' : 'Frequently asked questions'}</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {localizedFaqs.map((faq) => (
            <article className="py-4 first:pt-0 last:pb-0" key={faq.question}>
              <h3 className="text-sm font-extrabold text-slate-900">{faq.question}</h3>
              <p className="mt-2 text-xs leading-6 text-slate-600">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] border border-slate-200 bg-slate-950 p-5 text-white shadow-lg sm:p-6">
        <p className="text-[9px] font-black uppercase tracking-[0.18em] text-violet-300">
          {sw ? 'KAMPUNI INAYOENDESHA CHUOBASKET' : 'THE COMPANY BEHIND CHUOBASKET'}
        </p>
        <h2 className="mt-2 text-xl font-black">Brell Company</h2>
        <p className="mt-2 text-xs leading-6 text-white/70">
          {sw
            ? 'ChuoBasket inatengenezwa na kuendeshwa na Brell Company.'
            : 'ChuoBasket is developed and operated by Brell Company.'}
        </p>
        <p className="mt-3 text-xs font-bold text-white">
          {sw ? 'CEO na Mwanzilishi' : 'CEO & Founder'}: Elijah Bernard Mlemeta
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15" href="mailto:buildwebtz@gmail.com">
            buildwebtz@gmail.com
          </a>
          <a className="inline-flex min-h-10 items-center rounded-xl bg-[#128C7E] px-3 py-2 text-xs font-bold text-white hover:bg-[#0e796d]" href="https://wa.me/255784452159" rel="noopener noreferrer" target="_blank">
            WhatsApp +255 784 452 159
          </a>
        </div>
      </section>
    </main>
  );
}
