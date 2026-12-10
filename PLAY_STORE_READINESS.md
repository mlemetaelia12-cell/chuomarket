# ChuoBasket — Google Play readiness

Last reviewed: 10 December 2026

## Confirmed project choices

- Android app ID proposal: `com.brellcompany.chuobasket`
- App name: ChuoBasket
- Publisher brand: Brell Company
- Website / TWA origin: https://chuobasket.vercel.app
- Android wrapper: Bubblewrap Trusted Web Activity
- Minimum Android SDK configured for the wrapper: 23
- New-app target SDK requirement: Android 16 / API 36 or higher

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
- [ ] Android native project generated and built locally.
- [ ] Signed `.aab` created and tested on an Android device.
- [ ] Play App Signing certificate fingerprint obtained.
- [ ] `/.well-known/assetlinks.json` published with the verified Play App Signing SHA-256 fingerprint.
- [ ] Confirm app ID availability in Play Console.
- [ ] Complete the Play Console developer account and identity verification.
- [ ] Complete the Data safety form, content rating, target audience and store listing.
- [ ] Add store screenshots and feature graphic from the real release build.
- [ ] Complete the testing track required by the chosen account type.
- [ ] Google Play review and approval.

## Developer account decision

Google requires a one-time US$25 registration fee and the account owner must be at least 18 years old.

Choose **Organization** only if Brell Company is a legally verifiable organization and its Google Payments profile can match its legal name/address and D-U-N-S record. Google says the organization account requires a D-U-N-S number; applying directly through Dun & Bradstreet is free and can take up to 30 days.

Choose **Personal** if the account is for individual use and you do not currently represent a legally verifiable organization. New personal accounts created after 13 November 2023 must complete a closed test with at least 12 opted-in testers continuously for 14 days before applying for production access.

Do not select an account type based only on the public developer name. Google verifies the legal account owner and organization details.

## Legal and privacy review

Before production submission, the publisher must verify that the Privacy Policy accurately names the legal data controller, gives a working privacy contact, describes all data collected/shared by the release build, explains retention and deletion, and includes any required Tanzania PDPC registration / DPO / cross-border-transfer particulars. Do not claim a registration or approval that has not actually been obtained.

Payment records are not all deleted with an account. Orders are retained only in a pseudonymised archive profile for accounting/legal needs; user profile, listings, community posts, messages, reviews and associated uploaded files are removed. Ensure this retention practice matches the final privacy policy and applicable law.

## Official references

- Play Console signup: https://support.google.com/googleplay/android-developer/answer/6112435
- Account type and D-U-N-S: https://support.google.com/android-developer-console/answer/16641046
- Personal account testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Target API level: https://support.google.com/googleplay/android-developer/answer/11926878
- User data, deletion and Data safety: https://support.google.com/googleplay/android-developer/answer/10144311
- Bubblewrap: https://github.com/GoogleChromeLabs/bubblewrap
- Digital Asset Links: https://developers.google.com/digital-asset-links/v1/getting-started
