import { Link } from '@/i18n/navigation';

type DocumentKind = 'terms' | 'privacy';

const en = {
  terms: {
    label: 'TERMS OF SERVICE',
    title: 'Clear rules for a safer campus community',
    intro: 'These Terms of Service govern your use of ChuoBasket. By creating an account or using the app after accepting these Terms, you agree to follow them. The current version is effective 8 December 2026.',
    sections: [
      ['1. Who may use ChuoBasket', 'You must provide accurate account information, keep your sign-in details secure and use the service lawfully. You must be legally able to enter into an agreement. If you are under 18, use ChuoBasket only with the consent and supervision of a parent or legal guardian where required by law. You are responsible for activity carried out through your account.'],
      ['2. What ChuoBasket does', 'ChuoBasket provides tools for campus communities to discover listings, contact sellers, share learning materials, find services and communicate. Unless a payment flow expressly says otherwise, ChuoBasket is a platform connecting users; it is not the seller, buyer, delivery service, school, bank or guarantor of a transaction. Buyers and sellers make their own decisions and contract directly with each other.'],
      ['3. Listings and transactions', 'You must have the right to list an item or service and must describe it honestly, including its condition, price, availability and location. Do not list illegal, stolen, counterfeit, unsafe or prohibited goods or services. Do not impersonate another person, manipulate prices, post fake reviews, collect deposits deceptively or move users to suspicious payment links. Inspect goods and agree the terms directly with the other party before paying or handing anything over.'],
      ['4. Messages and media', 'Use messages only for lawful, respectful communication related to listings and campus activity. Do not send threats, harassment, scams, spam, malware, non-consensual intimate imagery, private information about others or unlawful content. Conversation access is limited by account permissions to the participants and authorised service operations, but messages are not represented as end-to-end encrypted. ChuoBasket may process reported content to investigate safety, fraud, abuse, legal requests or technical incidents.'],
      ['5. Payments and offline meetings', 'Where an in-app payment option is shown, the payment provider may apply its own terms, fees and privacy policy. Never share passwords, one-time codes or card security codes in chat. Unless a specific in-app escrow arrangement is expressly described, ChuoBasket does not hold money for a buyer, guarantee delivery, inspect every item or guarantee that a seller will perform. Meet in a public, well-lit place, tell someone where you are going and do not proceed if you feel unsafe.'],
      ['6. User content and intellectual property', 'You retain ownership of content you create. You give ChuoBasket a limited, non-exclusive permission to host, store, display, transmit, resize and process that content only as needed to operate, secure, moderate and improve the service. You must have permission to upload photos, documents, logos and other material. Do not upload copyright-protected course material unless you are authorised to share it.'],
      ['7. Safety, reports and moderation', 'You can report suspicious listings, messages or community posts using the reporting controls available in the app. ChuoBasket may review reports, remove or restrict content, limit features, suspend accounts or preserve records where reasonably necessary for safety, fraud prevention, service integrity or legal compliance. Moderation and seller verification are not guarantees that a user, listing or transaction is safe.'],
      ['8. Privacy', 'Our Privacy Policy explains what personal data we collect, why we use it, which service providers help us operate ChuoBasket, how long we keep information and how you can exercise your rights. By using the service you acknowledge that policy. Please read it before accepting these Terms.'],
      ['9. Availability and changes', 'We work to keep ChuoBasket available and secure, but the service may be interrupted for maintenance, network issues, third-party failures or events outside our control. Features may change or be discontinued. We may update these Terms; material changes will be presented in the app and a new acceptance may be required before continued use.'],
      ['10. Disclaimers and liability', 'To the extent permitted by applicable law, ChuoBasket is provided on an “as available” basis. We do not guarantee uninterrupted access, the accuracy of every user post, the quality or safety of an item, or that another user will complete a transaction. Nothing in these Terms removes rights or liabilities that cannot lawfully be excluded, including applicable consumer and data-protection rights.'],
      ['11. Suspension and ending use', 'You may stop using ChuoBasket and request account action through the in-app Safety & Help area. We may restrict or close an account for serious or repeated violations, fraud, threats, unlawful activity or risks to users or the service. We may retain limited records where required by law or necessary to resolve disputes, protect users or enforce these Terms.'],
      ['12. Governing law and contact', 'These Terms are intended to operate under the laws of the United Republic of Tanzania, subject to any mandatory rights that apply to you. For a safety concern, data request or account issue, use the Safety & Help area in ChuoBasket. The app operator should publish its verified legal name and contact details in the app before public launch.'],
    ],
  },
  privacy: {
    label: 'PRIVACY POLICY',
    title: 'Your information, handled with care',
    intro: 'This Privacy Policy explains how ChuoBasket handles personal data when you use the app. It is effective 8 December 2026 and should be read with the Terms of Service.',
    sections: [
      ['1. Information we collect', 'Depending on the features you use, we may process your username, display name, account identifiers, university, language, WhatsApp number, listings and photos, messages and shared products, community posts and uploaded documents, reports, notifications, payment references and receipts, and basic technical/security logs such as device, browser, request time and error information. We do not ask you to post passwords, one-time codes or full card details in messages.'],
      ['2. Why we use information', 'We use information to create and secure accounts, show the correct campus marketplace, publish and manage listings, deliver messages and notifications, handle uploads and downloads, process payments through available providers, prevent fraud and abuse, respond to reports, provide support, maintain records and improve reliability. We use only information reasonably relevant to these purposes.'],
      ['3. Legal grounds and your choices', 'We process information where it is needed to provide the service you request, to meet legal obligations, to protect users and the service, or where another lawful basis applies. Where consent is required, we ask for it. You can update profile information and control what you choose to post, subject to information that must be kept for legal, security or dispute reasons.'],
      ['4. Messages and private files', 'Messages are stored so they can be delivered and shown to conversation participants. Access is restricted through application permissions, and private chat images and learning files are stored in private object storage where configured. ChuoBasket messaging is not advertised as end-to-end encrypted. Authorised operational access may be needed to handle reports, security incidents, support requests or lawful demands.'],
      ['5. Service providers and sharing', 'We use technology providers to operate the service, including hosting and deployment, database, file storage and payment services where enabled. These providers process information for the purposes of delivering their services under their applicable agreements. We may disclose limited information to respond to lawful requests, protect users, investigate fraud or enforce our Terms. We do not sell personal data as a product.'],
      ['6. Storage, security and transfers', 'The operator must apply the Personal Data Protection Act, 2022 and applicable 2023 Regulations. A person collecting or processing personal data must be registered with the Personal Data Protection Commission (PDPC) as a data controller or data processor where the Act requires it. The operator must identify its data controller, appoint and publish an appropriate Data Protection Officer (DPO) contact, and ensure processors are engaged under written instructions and suitable safeguards. We use access controls and reasonable technical and organisational measures to protect information, but no internet service can guarantee absolute security. Our infrastructure providers may process data outside Tanzania. The operator must obtain any PDPC cross-border transfer permit or approval required before transferring personal data outside Tanzania and maintain the safeguards required by the Act and applicable Regulations. Before public launch, this notice must be completed with the operator\'s verified registered legal name, business/contact address, PDPC registration particulars and DPO contact; ChuoBasket does not claim those registrations or permits have already been obtained.'],
      ['7. Retention', 'We keep information while your account is active and for as long as needed to provide the service. Some records may be retained longer to meet legal, accounting, fraud-prevention, security or dispute-resolution requirements. We aim to delete or de-identify information when it is no longer needed for a lawful purpose.'],
      ['8. Your data rights', 'Subject to applicable law, you may request access to, correction of, deletion of or information about the processing of your personal data, and may object to or request restriction of certain processing. You may also complain to the Personal Data Protection Commission in Tanzania. Use Safety & Help in the app to start a request. We may need to verify your identity before acting.'],
      ['9. Children', 'ChuoBasket is designed for university and campus communities, not for children. If you believe a child has provided personal information without the required authorisation, contact us through Safety & Help so we can review it and take appropriate action.'],
      ['10. Changes and contact', 'We may update this Privacy Policy when our service or legal requirements change. We will show material updates in the app and request renewed acceptance where appropriate. For privacy questions or requests, use the in-app Safety & Help area. The operator\'s verified legal name, registered address, PDPC registration particulars and DPO contact must be published in this notice before public launch.'],
    ],
  },
};

const sw = {
  terms: {
    label: 'MASHARTI YA HUDUMA',
    title: 'Kanuni zilizo wazi kwa jamii salama ya vyuoni',
    intro: 'Masharti haya yanaongoza matumizi ya ChuoBasket. Kwa kufungua akaunti au kuendelea kutumia app baada ya kuyakubali, unakubali kuyafuata. Toleo hili linaanza kutumika tarehe 8 Desemba 2026.',
    sections: [
      ['1. Nani anaweza kutumia ChuoBasket', 'Toa taarifa sahihi za akaunti, linda taarifa zako za kuingia na tumia huduma kwa mujibu wa sheria. Lazima uwe na uwezo wa kisheria wa kuingia makubaliano. Ikiwa una umri chini ya miaka 18, tumia ChuoBasket tu kwa idhini na usimamizi wa mzazi au mlezi pale sheria inapohitaji. Unawajibika kwa shughuli zinazofanyika kupitia akaunti yako.'],
      ['2. ChuoBasket inafanya nini', 'ChuoBasket hutoa zana za kugundua bidhaa, kuwasiliana na wauzaji, kushiriki material za masomo, kutafuta huduma na kuwasiliana ndani ya jamii za vyuo. Isipokuwa ukurasa wa malipo useme wazi vinginevyo, ChuoBasket ni jukwaa linalounganisha watumiaji; si muuzaji, mnunuzi, msafirishaji, shule, benki wala mdhamini wa biashara. Wanunuzi na wauzaji hufanya maamuzi na makubaliano yao wenyewe.'],
      ['3. Bidhaa na miamala', 'Lazima uwe na haki ya kutangaza bidhaa au huduma na ueleze ukweli kuhusu hali, bei, upatikanaji na mahali ilipo. Usitangaze bidhaa au huduma haramu, za wizi, bandia, hatari au zilizopigwa marufuku. Usijifanye mtu mwingine, usipandishe bei kwa udanganyifu, usiweke reviews za uongo, usidanganye kuhusu deposit wala kuelekeza watumiaji kwenye link za malipo zinazotiliwa shaka. Kagua bidhaa na kubaliana masharti na mhusika kabla ya kulipa au kukabidhi kitu.'],
      ['4. Ujumbe na media', 'Tumia ujumbe kwa mawasiliano halali na ya heshima kuhusu bidhaa na shughuli za chuoni. Usitume vitisho, unyanyasaji, utapeli, spam, malware, picha za faragha zisizo na ridhaa, taarifa binafsi za wengine au maudhui haramu. Uwezo wa kuona mazungumzo unadhibitiwa kwa washiriki na operesheni za huduma zilizoidhinishwa, lakini ChuoBasket haisemi kuwa ujumbe wake una end-to-end encryption. ChuoBasket inaweza kuchakata maudhui yaliyoripotiwa ili kuchunguza usalama, utapeli, matumizi mabaya, maombi halali au hitilafu za kiufundi.'],
      ['5. Malipo na kukutana nje ya app', 'Pale chaguo la malipo ya ndani ya app linapoonyeshwa, mtoa huduma wa malipo anaweza kuwa na masharti, ada na sera yake ya faragha. Usishiriki password, OTP au security code ya kadi kwenye chat. Isipokuwa escrow ionyeshwe wazi, ChuoBasket haishikilii fedha za mnunuzi, haihakikishi delivery, haikagui kila bidhaa wala haihakikishi muuzaji atatimiza makubaliano. Kutana sehemu ya wazi yenye watu, mjulishe mtu unakoenda na usiendelee ikiwa hujisikii salama.'],
      ['6. Maudhui na haki miliki', 'Unaendelea kumiliki maudhui unayotengeneza. Unaipa ChuoBasket ruhusa yenye mipaka, isiyo ya kipekee, ya kuhifadhi, kuonyesha, kutuma na kuchakata maudhui hayo kadri inavyohitajika kuendesha, kulinda, kusimamia na kuboresha huduma. Lazima uwe na ruhusa ya kupakia picha, nyaraka, nembo au maudhui mengine. Usipakie notes au course materials zenye hakimiliki isipokuwa umeruhusiwa kuzishiriki.'],
      ['7. Usalama, ripoti na usimamizi', 'Unaweza kuripoti matangazo, ujumbe au community posts zenye mashaka kupitia vitufe vya report ndani ya app. ChuoBasket inaweza kuchunguza ripoti, kuondoa au kuzuia maudhui, kupunguza baadhi ya huduma, kusimamisha akaunti au kuhifadhi rekodi pale inapohitajika kwa usalama, kuzuia utapeli, uadilifu wa huduma au kufuata sheria. Verification ya muuzaji si dhamana kuwa mtu, bidhaa au biashara ni salama.'],
      ['8. Faragha', 'Sera yetu ya Faragha inaeleza taarifa tunazokusanya, sababu za kuzitumia, watoa huduma wanaotusaidia kuendesha ChuoBasket, muda wa kuzihifadhi na namna ya kutumia haki zako. Tafadhali isome kabla ya kukubali Masharti haya.'],
      ['9. Upatikanaji na mabadiliko', 'Tunajitahidi ChuoBasket ipatikane na iwe salama, lakini huduma inaweza kukatika kutokana na matengenezo, mtandao, hitilafu za watoa huduma wengine au sababu zilizo nje ya uwezo wetu. Vipengele vinaweza kubadilika au kuondolewa. Tunaweza kusasisha Masharti; mabadiliko muhimu yataonyeshwa ndani ya app na tunaweza kuhitaji ukubali upya kabla ya kuendelea.'],
      ['10. Dhamana na uwajibikaji', 'Kwa kiwango kinachoruhusiwa na sheria, ChuoBasket hutolewa kadri inavyopatikana. Hatuahidi huduma isiyokatika, usahihi wa kila post, ubora au usalama wa bidhaa, wala kwamba mtumiaji mwingine atakamilisha biashara. Hakuna sehemu ya Masharti haya inayofuta haki au wajibu ambao sheria hairuhusu kufutwa, ikiwemo haki za mlaji na za ulinzi wa data.'],
      ['11. Kusimamisha akaunti', 'Unaweza kuacha kutumia ChuoBasket na kuomba hatua kuhusu akaunti kupitia Safety & Help. Tunaweza kuzuia au kufunga akaunti kwa ukiukaji mkubwa au unaojirudia, utapeli, vitisho, shughuli haramu au hatari kwa watumiaji na huduma. Tunaweza kuhifadhi rekodi chache pale sheria inapotaka au zinapohitajika kutatua mgogoro, kulinda watumiaji au kutekeleza Masharti haya.'],
      ['12. Sheria na mawasiliano', 'Masharti haya yanalenga kutekelezwa chini ya sheria za Jamhuri ya Muungano wa Tanzania, bila kuondoa haki za lazima zinazokuhusu. Kwa suala la usalama, data au akaunti, tumia sehemu ya Safety & Help ndani ya ChuoBasket. Mwendeshaji wa app anapaswa kuweka jina lake rasmi la kisheria na mawasiliano yaliyothibitishwa kabla ya uzinduzi wa umma.'],
    ],
  },
  privacy: {
    label: 'SERA YA FARAGHA',
    title: 'Taarifa zako tunazishughulikia kwa uangalifu',
    intro: 'Sera hii inaeleza namna ChuoBasket inavyoshughulikia taarifa binafsi unapoitumia app. Inaanza kutumika tarehe 8 Desemba 2026 na inapaswa kusomwa pamoja na Masharti ya Huduma.',
    sections: [
      ['1. Taarifa tunazokusanya', 'Kulingana na vipengele unavyotumia, tunaweza kuchakata username, jina la kuonyesha, vitambulisho vya akaunti, chuo, lugha, namba ya WhatsApp, bidhaa na picha, ujumbe na bidhaa zinazoshirikishwa, community posts na nyaraka ulizopakia, ripoti, notifications, payment references na risiti, pamoja na rekodi za kiufundi/usalama kama kifaa, browser, muda wa request na taarifa za hitilafu. Hatukuombi uweke password, OTP au taarifa kamili za kadi ndani ya ujumbe.'],
      ['2. Kwa nini tunatumia taarifa', 'Tunatumia taarifa kufungua na kulinda akaunti, kuonyesha soko la chuo sahihi, kuchapisha na kusimamia matangazo, kupeleka ujumbe na notifications, kusimamia uploads na downloads, kuchakata malipo kupitia watoa huduma waliowezeshwa, kuzuia utapeli na matumizi mabaya, kujibu ripoti, kutoa msaada, kuhifadhi rekodi na kuboresha uimara wa huduma. Tunatumia taarifa zinazohitajika kwa madhumuni haya.'],
      ['3. Msingi wa kisheria na uchaguzi wako', 'Tunachakata taarifa pale inapohitajika kutoa huduma uliyoomba, kutimiza wajibu wa kisheria, kulinda watumiaji na huduma, au pale msingi mwingine halali unapotumika. Pale ridhaa inapohitajika tunaomba ridhaa. Unaweza kusasisha taarifa za wasifu na kudhibiti unachochagua kuchapisha, kwa kuzingatia taarifa zinazopaswa kuhifadhiwa kwa sababu za sheria, usalama au migogoro.'],
      ['4. Ujumbe na mafaili binafsi', 'Ujumbe huhifadhiwa ili uweze kupelekwa na kuonyeshwa kwa washiriki wa mazungumzo. Ufikiaji unadhibitiwa kwa ruhusa za app, na picha za chat pamoja na nyaraka za masomo huhifadhiwa kwenye private object storage pale inapowezeshwa. Ujumbe wa ChuoBasket haujatangazwa kuwa end-to-end encrypted. Ufikiaji wa operesheni ulioidhinishwa unaweza kuhitajika kushughulikia ripoti, matukio ya usalama, msaada au maombi halali.'],
      ['5. Watoa huduma na kushiriki taarifa', 'Tunatumia watoa huduma wa teknolojia kuendesha huduma, ikiwemo hosting/deployment, database, file storage na malipo pale yanapowezeshwa. Watoa huduma hao huchakata taarifa ili kutoa huduma zao chini ya makubaliano yanayowahusu. Tunaweza kutoa taarifa chache kujibu maombi halali, kulinda watumiaji, kuchunguza utapeli au kutekeleza Masharti. Hatuuzi taarifa binafsi kama bidhaa.'],
      ['6. Uhifadhi, usalama na uhamishaji', 'Mwendeshaji lazima azingatie Sheria ya Ulinzi wa Taarifa Binafsi ya mwaka 2022 pamoja na Kanuni husika za mwaka 2023. Mtu anayekusanya au kuchakata taarifa binafsi anatakiwa kusajiliwa na Personal Data Protection Commission (PDPC) kama data controller au data processor pale sheria inapohitaji. Mwendeshaji lazima atambue data controller, ateue na achapishe mawasiliano ya Afisa wa Ulinzi wa Taarifa (DPO), na ahakikishe watoa huduma wanaochakata data wanafanya hivyo kwa maelekezo ya maandishi na kinga zinazofaa. Tunatumia udhibiti wa ufikiaji na hatua za kiufundi/kiutawala zinazofaa kulinda taarifa, lakini hakuna huduma ya intaneti inayoweza kuhakikishia usalama wa asilimia 100. Watoa huduma wa miundombinu wanaweza kuchakata data nje ya Tanzania. Mwendeshaji lazima apate kibali au idhini yoyote ya PDPC inayohitajika kabla ya kuhamisha taarifa binafsi nje ya Tanzania na kudumisha kinga zinazotakiwa na sheria na Kanuni husika. Kabla ya uzinduzi wa umma, taarifa hii lazima ijazwe kwa jina halali lililosajiliwa la mwendeshaji, anwani ya biashara/mawasiliano, taarifa za usajili wa PDPC na mawasiliano ya DPO; ChuoBasket haidai kuwa usajili au vibali hivyo vimeshapatikana.'],
      ['7. Muda wa kuhifadhi', 'Tunatunza taarifa wakati akaunti yako ipo hai na kwa muda unaohitajika kutoa huduma. Baadhi ya rekodi zinaweza kuhifadhiwa zaidi ili kutimiza sheria, uhasibu, kuzuia utapeli, usalama au kutatua migogoro. Tunajitahidi kufuta au kuondoa utambulisho wa taarifa pale zisipohitajika tena kwa madhumuni halali.'],
      ['8. Haki zako kuhusu data', 'Kwa kuzingatia sheria, unaweza kuomba kuona taarifa zako, kuzisahihisha, kuzifuta au kujulishwa namna zinavyochakatwa, na unaweza kupinga au kuomba kusimamisha baadhi ya uchakataji. Unaweza pia kuwasilisha malalamiko kwa Personal Data Protection Commission nchini Tanzania. Tumia Safety & Help ndani ya app kuanzisha ombi; tunaweza kuhitaji kuthibitisha utambulisho wako.'],
      ['9. Watoto', 'ChuoBasket imeundwa kwa jamii za vyuo, si kwa watoto. Ukidhani mtoto ametoa taarifa binafsi bila idhini inayohitajika, wasiliana nasi kupitia Safety & Help ili tukague na kuchukua hatua zinazofaa.'],
      ['10. Mabadiliko na mawasiliano', 'Tunaweza kusasisha Sera hii huduma au sheria zinapobadilika. Mabadiliko muhimu yataonyeshwa ndani ya app na tunaweza kuomba ukubali upya pale inapofaa. Kwa maswali au maombi ya faragha, tumia sehemu ya Safety & Help. Jina halali lililosajiliwa la mwendeshaji, anwani yake, taarifa za usajili wa PDPC na mawasiliano ya DPO lazima zichapishwe kwenye sera hii kabla ya uzinduzi wa umma.'],
    ],
  },
};

export function LegalDocument({ kind }: { kind: DocumentKind }) {
  const isTerms = kind === 'terms';
  const [english, swahili] = isTerms ? [en.terms, sw.terms] : [en.privacy, sw.privacy];

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 pb-28 pt-4 sm:px-6 sm:pt-7">
      <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0b1d42] via-[#173b78] to-[#7d246f] p-6 text-white shadow-xl sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-20 -z-10 size-72 rounded-full bg-pink-400/25 blur-3xl" />
        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-pink-200">{english.label}</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">{english.title}</h1>
        <p className="mt-4 max-w-3xl text-xs leading-6 text-white/75">{english.intro}</p>
        <p className="mt-2 text-[10px] font-bold text-white/55">Toleo / Version 2026-12-08.1</p>
      </header>
      <div className="grid gap-5">
        <section className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-lg font-black text-slate-900">{swahili.label} — {swahili.title}</h2>
          <p className="mt-2 text-xs leading-6 text-slate-600">{swahili.intro}</p>
          <div className="mt-5 space-y-5">
            {swahili.sections.map(([heading, body]) => (
              <section className="space-y-1.5" key={heading}>
                <h3 className="text-sm font-extrabold text-slate-900">{heading}</h3>
                <p className="text-xs leading-6 text-slate-600">{body}</p>
              </section>
            ))}
          </div>
        </section>
        <section className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-lg font-black text-slate-900">{english.label} — {english.title}</h2>
          <p className="mt-2 text-xs leading-6 text-slate-600">{english.intro}</p>
          <div className="mt-5 space-y-5">
            {english.sections.map(([heading, body]) => (
              <section className="space-y-1.5" key={heading}>
                <h3 className="text-sm font-extrabold text-slate-900">{heading}</h3>
                <p className="text-xs leading-6 text-slate-600">{body}</p>
              </section>
            ))}
          </div>
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs text-blue-900">
        <span className="font-bold">{isTerms ? 'Privacy Policy / Sera ya Faragha' : 'Terms of Service / Masharti ya Huduma'}</span>
        <Link className="font-extrabold underline underline-offset-2" href={isTerms ? '/privacy' : '/terms'}>{isTerms ? 'Open privacy policy' : 'Open terms of service'}</Link>
        <Link className="ml-auto font-extrabold underline underline-offset-2" href="/trust">Safety & Help</Link>
      </div>
      <p className="text-[10px] leading-5 text-slate-400">
        This is a platform policy draft, not a substitute for advice from a qualified Tanzanian lawyer. The operator should have the final version reviewed and add its verified legal identity and contact details before public launch.
      </p>
    </main>
  );
}
