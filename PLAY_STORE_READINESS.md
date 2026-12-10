# ChuoBasket — Google Play readiness

Last reviewed: 10 December 2026

## Confirmed publishing choices

- Developer account type: **Personal** (confirmed by the app owner on 10 December 2026).
- Public developer name: **Brell Company** (Google allows the developer name to differ from the account owner's legal name).
- Legal account owner: the individual account holder; their legal name and address must match their linked Google Payments profile and accepted verification documents.
- App name: ChuoBasket.
- Android application ID proposal: `com.brellcompany.chuobasket` (must be confirmed as available when creating the Play Console app).
- Website / TWA origin: https://chuobasket.vercel.app
- Android wrapper: Bubblewrap Trusted Web Activity (TWA).
- Minimum Android SDK configured for the wrapper: 23.
- New-app target SDK requirement: Android 16 / API 36 or higher.

Brell Company is currently a publisher/brand name, not a registered organization. Do not create an Organization developer account or submit Brell Company as a legal company identity unless it becomes legally registered and can be verified.

## Current implementation status

- [x] Production PWA manifest and icon resources exist.
- [x] English and Swahili app routes exist.
- [x] Android Bubblewrap configuration scaffolded in `android/twa-manifest.json`.
- [x] Android build instructions pin Bubblewrap CLI `1.27.0` and explicitly verify target SDK 36.
- [x] In-app and external account-deletion route implemented at `/en/delete-account` and `/sw/delete-account`.
- [x] Account deletion is discoverable from Profile and Help Centre in English and Swahili.
- [x] Privacy Policy explains account deletion, associated content removal and pseudonymised order retention.
- [x] User-owned R2 media is cleaned before account deletion.
- [x] Marketplace profile and related user content are removed when the auth identity is deleted.
- [x] Order records are retained for accounting/legal purposes after moving them to an anonymised, non-login archive profile.
- [ ] Play Console Personal developer account registered and identity verified.
- [ ] Verify access to an Android device using the Play Console mobile app.
- [ ] Confirm `com.brellcompany.chuobasket` is available and create the app in Play Console.
- [ ] Android native project generated and built locally.
- [ ] Signed `.aab` created and tested on an Android device.
- [ ] Play App Signing certificate fingerprint obtained.
- [ ] `/.well-known/assetlinks.json` published with the verified Play App Signing SHA-256 fingerprint.
- [ ] Complete the Data safety form, content rating, target audience and store listing.
- [ ] Add store screenshots and feature graphic from the real release build.
- [ ] Closed test completed with at least 12 opted-in testers continuously for 14 days.
- [ ] Apply for production access and receive Google's approval.
- [ ] Google Play production review and approval.

## Personal developer account requirements (Tanzania)

Google requires a one-time US$25 developer registration fee and the account owner must be at least 18 years old. The public developer name may be different from the legal name, but the legal name/address in the linked Google Payments profile must match the verification documents.

For a Personal developer account in Tanzania, Google's current verification guidance lists:

Accepted government-issued photo ID examples:
- Passport.
- Tanzanian National ID / NIDA card.
- Zanzibar identification card.
- Voter card.
- Driving licence.

Proof of address examples:
- A government-issued photo ID that includes the address.
- Electricity, water, gas, internet or cable utility bill.
- Insurance statement.
- Credit-card or bank statement.

The proof-of-address document must show the same full name and complete address as the Payments profile and must have been issued within the previous 90 days. Use genuine, unedited documents and enter details exactly as shown. Do not send identity documents, payment details or passwords in this repository or in chat.

After account registration, personal account owners must also verify access to an Android device using the Play Console mobile app before publishing. Follow the instructions shown inside Play Console.

No D-U-N-S number is required for this Personal-account route. The account holder must complete registration and identity verification directly in Play Console.

## Personal-account closed testing

New Personal developer accounts created after 13 November 2023 must run a closed test with at least 12 testers opted in continuously for at least 14 days before applying for production access.

- Recruit at least 12 real testers who can use Android and have their own Google accounts.
- Add their Google accounts to the closed-testing track, then have each tester opt in using the Play testing link.
- The 14-day period only counts while each tester remains opted in. If a tester opts out and rejoins, their continuous period starts again.
- Ask testers to use the app meaningfully and report bugs. Google can require additional testing if there are too few active testers or insufficient engagement.
- See `PLAY_STORE_CLOSED_TEST_PLAN.md` for the app-specific test cases and feedback template.

Do not create fake accounts, use automated sign-ups, or claim testers have completed testing when they have not.

## Digital Asset Links

The TWA must prove that the Android package and website belong to the same publisher. After creating the app in Play Console and enrolling in Play App Signing:

1. Copy the **App signing key certificate SHA-256** fingerprint from Play Console → App integrity.
2. Create `public/.well-known/assetlinks.json` with:
   - namespace: `android_app`
   - package_name: `com.brellcompany.chuobasket`
   - sha256_cert_fingerprints: the exact Play App Signing SHA-256 fingerprint
   - relation: `delegate_permission/common.handle_all_urls`
3. Deploy and verify the file at https://chuobasket.vercel.app/.well-known/assetlinks.json.
4. Verify that it returns HTTP 200 and the statement matches the Play App Signing certificate.

Do not publish a placeholder fingerprint. Until the correct fingerprint is installed and verified, Chrome may show browser UI instead of a trusted fullscreen TWA.

## Legal and privacy review

Before production submission, the publisher must verify that the Privacy Policy accurately identifies the legal data controller, provides a working privacy contact, describes all data collected/shared by the release build, explains retention and deletion, and includes any required Tanzania PDPC registration, DPO and cross-border-transfer particulars. Do not claim a registration or approval that has not actually been obtained.

The current Privacy Policy intentionally states that required operator identity and applicable PDPC particulars still need to be completed before public launch. The individual developer account and the app's data controller are related but are not automatically the same legal concept; complete the policy with the correct operator details and obtain Tanzanian legal/privacy review before public release.

Payment/order records are not all deleted with an account. Orders are retained only in a pseudonymised archive profile for accounting/legal needs; user profile, listings, community posts, messages, reviews and associated uploaded files are removed. Confirm that this retention practice matches applicable law and the final published policy.

## Official references

- Play Console signup and requirements: https://support.google.com/googleplay/android-developer/answer/6112435
- Required personal and organization account information: https://support.google.com/googleplay/android-developer/answer/13628312
- Tanzania developer identity documents: https://support.google.com/googleplay/android-developer/answer/15633622?co=GENIE.CountryCode%3DTZ
- Personal account testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Target API level: https://support.google.com/googleplay/android-developer/answer/11926878
- User data, deletion and Data safety: https://support.google.com/googleplay/android-developer/answer/10144311
- Bubblewrap CLI: https://github.com/GoogleChromeLabs/bubblewrap
- Digital Asset Links: https://developers.google.com/digital-asset-links/v1/getting-started
