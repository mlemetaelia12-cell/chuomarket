import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

import { DeleteAccountForm } from '@/components/auth/delete-account-form';
import { getSession } from '@/lib/session';

export default async function DeleteAccountPage() {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  const sw = locale === 'sw';

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 pb-28 pt-8 sm:px-6">
      <header className="rounded-[26px] bg-slate-950 p-6 text-white shadow-xl sm:p-8">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-300">
          CHUOBASKET · ACCOUNT & DATA
        </p>
        <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
          {sw ? 'Futa akaunti na data zako' : 'Delete your account and data'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-white/75">
          {sw
            ? 'Unaweza kuomba kufutwa kwa akaunti yako ya ChuoBasket kupitia ukurasa huu, hata ukiufungua nje ya app.'
            : 'You can request deletion of your ChuoBasket account from this page, including when you open it outside the app.'}
        </p>
      </header>

      {session ? (
        <>
          <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-5 text-rose-950">
            <p className="font-extrabold">{sw ? 'Hatua hii haiwezi kutenguliwa' : 'This action cannot be undone'}</p>
            <p>
              {sw
                ? 'Wasifu wako, matangazo, ujumbe, reviews, machapisho, taarifa za akaunti na faili zako zinazohusishwa na akaunti zitafutwa. Rekodi chache za malipo zinaweza kuhifadhiwa kwa masharti ya kisheria na uhasibu, lakini zitaondolewa uhusiano wake na utambulisho wako.'
                : 'Your profile, listings, messages, reviews, posts, account details and associated uploaded files will be deleted. Limited payment/order records may be retained where required for accounting or legal purposes, but they will be detached from your identity.'}
            </p>
          </div>
          <DeleteAccountForm />
        </>
      ) : (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-extrabold text-slate-900">
            {sw ? 'Ingia ili kuthibitisha umiliki wa akaunti' : 'Sign in to verify account ownership'}
          </h2>
          <p className="text-sm leading-6 text-slate-600">
            {sw
              ? 'Kwa usalama, lazima uingie kwenye akaunti unayotaka kufuta. Baada ya kuingia, fungua tena ukurasa huu au tumia kiungo cha Futa akaunti kwenye wasifu wako.'
              : 'For security, you must sign in to the account you want to delete. After signing in, reopen this page or use the Delete account link in your profile.'}
          </p>
          <Link className="inline-flex min-h-11 items-center rounded-full bg-brand-700 px-5 py-3 text-sm font-extrabold text-white" href="/login">
            {sw ? 'Ingia kwenye ChuoBasket' : 'Sign in to ChuoBasket'}
          </Link>
          <p className="text-xs leading-5 text-slate-500">
            {sw ? 'Ukishindwa kuingia, wasiliana nasi kupitia ' : 'If you cannot access your account, contact us at '}
            <a className="font-bold underline" href="mailto:buildwebtz@gmail.com?subject=ChuoBasket%20Account%20Deletion%20Help">buildwebtz@gmail.com</a>.
          </p>
        </section>
      )}
    </main>
  );
}
