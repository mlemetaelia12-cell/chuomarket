import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

import { DeleteAccountForm } from '@/components/auth/delete-account-form';
import { getSession } from '@/lib/session';

export default async function DeleteAccountPage() {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  const sw = locale === 'sw';

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 pb-28 pt-8 sm:px-6 sm:pt-10">
      <header className="space-y-2">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">CHUOBASKET · ACCOUNT</p>
        <h1 className="text-3xl font-black tracking-tight text-[#102d5b]">{sw ? 'Futa akaunti' : 'Delete Account'}</h1>
        <p className="max-w-lg text-sm leading-6 text-slate-500">
          {sw ? 'Dhibiti ombi la kufuta akaunti yako na taarifa zinazohusishwa nayo.' : 'Manage the request to delete your account and its associated information.'}
        </p>
      </header>

      {session ? (
        <>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start gap-3 p-4 sm:p-5">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">!</span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-slate-900">{sw ? 'Taarifa zitakazofutwa' : 'Information that will be deleted'}</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {sw ? 'Wasifu, matangazo, ujumbe, reviews, machapisho na mafaili yanayohusishwa na akaunti yako.' : 'Your profile, listings, messages, reviews, posts and files associated with your account.'}
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 p-4 sm:p-5">
              <h2 className="text-sm font-extrabold text-slate-900">{sw ? 'Taarifa zinazoweza kubaki' : 'Information that may be retained'}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {sw ? 'Rekodi chache za malipo au miamala zinaweza kuhifadhiwa pale sheria au uhasibu unapohitaji.' : 'Limited payment or transaction records may be retained where required for legal or accounting purposes.'}
              </p>
              <details className="mt-3 rounded-xl bg-[#f6f8fb] px-3 py-2.5">
                <summary className="cursor-pointer text-xs font-bold text-[#102d5b]">{sw ? 'Soma maelezo zaidi' : 'Learn more'}</summary>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {sw ? 'Rekodi hizo zitaondolewa uhusiano na utambulisho wako pale inapowezekana na haitatumika kuingia kwenye akaunti tena.' : 'Where applicable, retained records will be detached from your identity and cannot be used to sign in to your account.'}
                </p>
                <Link className="mt-2 inline-flex text-xs font-bold text-[#31588a] underline" href="/privacy">{sw ? 'Sera ya faragha' : 'Privacy policy'}</Link>
              </details>
            </div>
          </section>
          <p className="px-1 text-[11px] leading-5 text-slate-400">
            {sw ? 'Ukifuta akaunti, hatua hiyo haiwezi kutenguliwa.' : 'Account deletion is permanent and cannot be undone.'}
          </p>
          <DeleteAccountForm />
        </>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-slate-900">{sw ? 'Ingia ili kuthibitisha umiliki wa akaunti' : 'Sign in to verify account ownership'}</h2>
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
