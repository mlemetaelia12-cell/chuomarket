import type { Metadata, Viewport } from 'next';
import Image from 'next/image';
import { Suspense } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';

import { AppSplashScreen } from '@/components/branding/app-splash-screen';
import { PwaRuntime } from '@/components/pwa/pwa-runtime';
import { LegalAcceptanceGate } from '@/components/legal/legal-acceptance-gate';
import { UniversityGate } from '@/components/auth/university-gate';
import { BottomNavigation } from '@/components/navigation/bottom-navigation';
import { AppearanceProvider } from '@/components/appearance/appearance-provider';
import { AppearanceControl } from '@/components/appearance/appearance-control';
import { LanguageSwitcher } from '@/components/navigation/language-switcher';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

import '../globals.css';

const appearanceBootstrap = `(function(){try{var p=JSON.parse(localStorage.getItem('chuobasket:appearance')||'{}');var m=p.mode||'system';var dark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var d=new Date();var n=d.getHours()*60+d.getMinutes();var parse=function(v,f){return typeof v==='string'&&/^([01]\\d|2[0-3]):[0-5]\\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):f;};var s=parse(p.darkStart,1140);var e=parse(p.lightStart,360);var a=s===e?true:(s>e?n>=s||n<e:n>=s&&n<e);var x=m==='dark'||(m==='system'&&dark)||(m==='auto'&&a);document.documentElement.dataset.theme=x?'dark':'light';document.documentElement.style.colorScheme=x?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}})();`;
const pwaIcon = '/icons/chuobasket-pwa-20261209.png?v=20261210-pdf-favicon-fix';
const appleTouchIcon = '/icons/chuobasket-apple-touch-20261209.png?v=20261210-pdf-favicon-fix';

export async function generateMetadata({
  params,
}: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const sw = locale === 'sw';
  const title = sw
    ? 'ChuoBasket™ — Soko la Wanafunzi la Vyuo Tanzania'
    : "ChuoBasket™ — Tanzania's Multi-University Student Marketplace";
  const description = sw
    ? 'ChuoBasket ni soko na jukwaa la jamii ya wanafunzi wa vyuo mbalimbali Tanzania. Nunua na uza bidhaa, pata huduma za wanafunzi, wasiliana na wauzaji, soma tathmini na gundua taarifa za chuoni.'
    : 'ChuoBasket is a Tanzania-focused multi-university student marketplace and campus community platform. Buy and sell products, discover student services, chat with sellers, read reviews and find campus resources.';

  return {
    metadataBase: new URL('https://chuobasket.vercel.app'),
    title: {
      default: title,
      template: '%s | ChuoBasket™',
    },
    description,
    applicationName: 'ChuoBasket',
    category: 'shopping',
    keywords: [
      'ChuoBasket',
      'Chuobasket Tanzania',
      'student marketplace Tanzania',
      'university marketplace Tanzania',
      'campus marketplace',
      'buy and sell on campus',
      'student services Tanzania',
      'university students',
      'Brell Company',
    ],
    authors: [{ name: 'Brell Company' }],
    creator: 'Brell Company',
    publisher: 'Brell Company',
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: '/en',
        sw: '/sw',
      },
    },
    openGraph: {
      type: 'website',
      siteName: 'ChuoBasket',
      title,
      description,
      url: `/${locale}`,
      locale: sw ? 'sw_TZ' : 'en_TZ',
      images: [
        {
          url: pwaIcon,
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
      images: [pwaIcon],
    },
    // Version the manifest URL so installed browsers fetch its refreshed icon list.
    manifest: '/manifest.webmanifest?v=20261210-pdf-favicon-fix',
    icons: {
      icon: [
        { url: pwaIcon, sizes: '512x512', type: 'image/png' },
        { url: '/api/pwa/icon-192?v=20261210-pdf-favicon-fix', sizes: '192x192', type: 'image/png' },
      ],
      shortcut: pwaIcon,
      apple: [
        { url: appleTouchIcon, sizes: '512x512', type: 'image/png' },
      ],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: 'ChuoBasket',
    },
  };
}

export const viewport: Viewport = {
  themeColor: '#07172F',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

type LocaleLayoutProps = Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} /></head>
      <body
        className={`${plusJakartaSans.variable} min-h-screen bg-canvas font-sans text-ink antialiased`}
        suppressHydrationWarning
      >
        <NextIntlClientProvider messages={messages}>
          <AppearanceProvider>
          <PwaRuntime />
          <AppSplashScreen />
          <UniversityGate />
          <LegalAcceptanceGate />

          <a
            className="sr-only fixed left-4 top-4 z-[100] rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white focus:not-sr-only"
            href="#main-content"
          >
            {locale === 'sw' ? 'Ruka kwenda kwenye maudhui' : 'Skip to main content'}
          </a>

          <header className="app-shell-header sticky top-0 z-30 border-b border-divider bg-white/90 shadow-sm backdrop-blur-xl">
            <div className="mx-auto flex h-[68px] w-full max-w-6xl items-center justify-between px-4 sm:px-6">
              <Link
                aria-label="Chuobasket home"
                className="group inline-flex items-center gap-2.5"
                href="/"
              >
                <Image
                  alt="Chuobasket"
                  className="size-10 rounded-xl object-cover shadow-sm transition group-hover:scale-105"
                  height={40}
                  priority
                  src={pwaIcon}
                  width={40}
                />

                <span className="text-lg font-black tracking-tight text-brand-950">
                  Chuobasket
                </span>
              </Link>

              <div className="flex items-center gap-3">
                <AppearanceControl />
                <Suspense
                  fallback={
                    <div
                      aria-hidden="true"
                      className="h-10 w-24 rounded-full border border-divider bg-slate-50"
                    />
                  }
                >
                  <LanguageSwitcher />
                </Suspense>
              </div>
            </div>
          </header>

          <div
            className="app-shell-content mx-auto min-h-[calc(100svh-68px)] w-full max-w-6xl pb-36 pt-6 sm:pt-8"
            id="main-content"
            tabIndex={-1}
          >
            {children}
          </div>

          <BottomNavigation />
          </AppearanceProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
