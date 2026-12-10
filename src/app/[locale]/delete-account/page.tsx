import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

import { DeleteAccountForm } from '@/components/auth/delete-account-form';
import { getSession } from '@/lib/session';

export default async function DeleteAccountPage() {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  const sw = locale === 'sw';

  return (
    <main className="mx-auto max-w-lg space-y-3 px-3 pb-24 pt-4 sm:max-w-xl sm:space-y-5 sm:px-6 sm:pb-28 sm:pt-10">
      <header className="space-y-1.5 sm:space-y-2">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">CHUOBASKET · ACCOUNT</p>
        <h1 className="text-2xl font-black tracking-tight text-[#102d5b] sm:text-3xl">{sw ? 'Futa akaunti' : 'Delete Account'}</h1>
        <p className="max-w-lg text-xs leading-5 text-slate-500 sm:text-sm sm:leading-6">
          {sw ? 'Dhibiti ombi la kufuta akaunti yako na taarifa zinazohusishwa nayo.' : 'Manage the request to delete your account and its associated information.'}
        </p>
      </header>

      {session ? (
        <>
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm sm:rounded-2xl">
            <div className="flex items-start gap-2.5 p-3 sm:gap-3 sm:p-5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-xs text-rose-600 sm:size-9 sm:rounded-xl">!</span>
              <div className="min-w-0">
                <h2 className="text-xs font-extrabold text-slate-900 sm:text-sm">{sw ? 'Taarifa zitakazofutwa' : 'Information that will be deleted'}</h2>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500 sm:mt-1 sm:text-xs sm:leading-5">
                  {sw ? 'Wasifu, matangazo, ujumbe, reviews, machapisho na mafaili yanayohusishwa na akaunti yako.' : 'Your profile, listings, messages, reviews, posts and files associated with your account.'}
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 p-3 sm:p-5">
              <h2 className="text-xs font-extrabold text-slate-900 sm:text-sm">{sw ? 'Taarifa zinazoweza kubaki' : 'Information that may be retained'}</h2>
              <p className="mt-0.5 text-[11px] leading-4 text-slate-500 sm:mt-1 sm:text-xs sm:leading-5">
                {sw ? 'Rekodi chache za malipo au miamala zinaweza kuhifadhiwa pale sheria au uhasibu unapohitaji.' : 'Limited payment or transaction records may be retained where required for legal or accounting purposes.'}
              </p>
              <details className="mt-2 rounded-lg bg-[#f6f8fb] px-3 py-2 sm:mt-3 sm:rounded-xl sm:py-2.5">
                <summary className="cursor-pointer text-xs font-bold text-[#102d5b]">{sw ? 'Soma maelezo zaidi' : 'Learn more'}</summary>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {sw ? 'Rekodi hizo zitaondolewa uhusiano na utambulisho wako pale inapowezekana na haitatumika kuingia kwenye akaunti tena.' : 'Where applicable, retained records will be detached from your identity and cannot be used to sign in to your account.'}
                </p>
                <Link className="mt-2 inline-flex text-xs font-bold text-[#31588a] underline" href="/privacy">{sw ? 'Sera ya faragha' : 'Privacy policy'}</Link>
              </details>
            </div>
          </section>
          <p className="px-1 text-[10px] leading-4 text-slate-400 sm:text-[11px] sm:leading-5">
            {sw ? 'Ukifuta akaunti, hatua hiyo haiwezi kutenguliwa.' : 'Account deletion is permanent and cannot be undone.'}
          </p>
          <DeleteAccountForm />
        </>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-5">
          <h2 className="text-xs font-extrabold text-slate-900 sm:text-sm">{sw ? 'Ingia ili kuthibitisha umiliki wa akaunti' : 'Sign in to verify account ownership'}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {sw ? 'Kwa usalama, lazima uingie kwenye akaunti unayotaka kufuta.' : 'For your security, sign in to the account you want to delete.'}
          </p>
          <Link className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#102d5b] px-5 py-3 text-sm font-extrabold text-white" href="/login">
            {sw ? 'Ingia kwenye ChuoBasket' : 'Sign in to ChuoBasket'}
          </Link>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            {sw ? 'Ukishindwa kuingia, wasiliana nasi kupitia ' : 'Need help accessing your account? Contact '}
            <a className="font-bold underline" href="mailto:buildwebtz@gmail.com?subject=ChuoBasket%20Account%20Deletion%20Help">buildwebtz@gmail.com</a>.
          </p>
        </section>
      )}
    </main>
  );
}
