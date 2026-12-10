import { Link } from '@/i18n/navigation';
import { getLocale } from 'next-intl/server';

export default async function AccountDeletedPage() {
  const locale = await getLocale();
  const sw = locale === 'sw';

  return (
    <main className="mx-auto max-w-xl px-4 pb-28 pt-16 text-center sm:px-6">
      <div className="rounded-[28px] border border-emerald-200 bg-white p-7 shadow-sm sm:p-9">
        <span aria-hidden="true" className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-700">✓</span>
        <h1 className="mt-5 text-2xl font-black text-slate-950">
          {sw ? 'Akaunti imefutwa' : 'Account deleted'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {sw
            ? 'Akaunti yako na maudhui yanayohusishwa nayo vimefutwa. Rekodi chache za miamala zinaweza kubaki bila kuhusishwa na utambulisho wako pale sheria au uhasibu unapohitaji.'
            : 'Your account and associated content have been deleted. A limited set of transaction records may remain detached from your identity where required for legal or accounting purposes.'}
        </p>
        <Link className="mt-6 inline-flex min-h-11 items-center rounded-full bg-brand-700 px-5 py-3 text-sm font-extrabold text-white" href="/">
          {sw ? 'Rudi ChuoBasket' : 'Return to ChuoBasket'}
        </Link>
      </div>
    </main>
  );
}
