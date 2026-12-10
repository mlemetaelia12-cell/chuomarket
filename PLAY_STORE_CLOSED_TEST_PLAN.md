# ChuoBasket — Personal Play Console closed-test plan

This plan is for the confirmed **Personal** developer account. It is a real-user quality test, not a shortcut around Google's testing requirement.

## Google Play requirement

For new Personal developer accounts created after 13 November 2023, Google requires a closed test with at least 12 testers opted in continuously for at least 14 days before the developer can apply for production access. A tester who opts out and rejoins starts a new continuous period. Google may ask for more testing if engagement is insufficient.

Official policy: https://support.google.com/googleplay/android-developer/answer/14151465

Personal account owners must also verify access to an Android device using the Play Console mobile app before publishing.

## Before inviting testers

- [ ] Create and verify the Personal Play Console account.
- [ ] Complete Play Console's Android-device verification step using the Play Console mobile app.
- [ ] Create the ChuoBasket app using package ID `com.brellcompany.chuobasket`, after checking that the ID is available.
- [ ] Upload a signed Android App Bundle to Internal testing first and check it on real devices.
- [ ] Complete the Play Console app setup needed to create a Closed testing release.
- [ ] Verify the privacy policy, external account-deletion page, Data safety answers and store listing against the actual release build.
- [ ] Prepare a support channel for test feedback.

## Recruit the testers

Recruit at least 12 real people who use Android and can test the app. University classmates and trusted campus contacts are suitable candidates. It is sensible to recruit a few extra testers in case someone opts out or becomes unavailable.

Use each tester's own Google account. Add the account to the closed-testing tester list (or the approved Google Group), publish the closed-test release, and send the opt-in URL. A tester counts only after they have opted in to that closed test. Keep the test running and ensure at least 12 remain opted in for the whole 14-day period.

Do not ask testers to share passwords, OTPs, payment details or identity documents. Do not invent engagement or create fake tester accounts.

## What testers should check

Each tester should try the features that match their account and device:

1. **Install and launch:** opt in, install from Google Play, open the app, check the ChuoBasket icon, splash screen, orientation, navigation and links.
2. **Accounts:** create an account, sign in, sign out, reset a password where available, and verify that English/Swahili switching works.
3. **University discovery:** select a university, browse the marketplace, filter listings and open seller profiles.
4. **Marketplace:** create a test listing, upload product photos, edit or delete the listing, save/unsave an item, and inspect listing details.
5. **Chat:** send and receive text, product shares and permitted images; verify that only the conversation participants can access private conversations.
6. **Community and learning files:** create a test post, attach a PDF, preview it on Android, download it, and check that the content is readable.
7. **Housing and services:** browse, filter and open relevant posts or service listings.
8. **Trust and safety:** inspect seller verification/review presentation, report a test listing or post, and test help/support navigation.
9. **Notifications:** check permission prompts and notification behaviour where enabled.
10. **Account deletion:** use a dedicated test account only. Verify the Profile and Help Centre deletion links, confirmation flow, and external deletion page. Never ask a tester to delete their main account.
11. **Reliability:** repeat key flows on different Android versions and screen sizes, including slower networks. Record freezes, blank pages, repeated loading, upload errors and crashes.

Never conduct real payments as part of routine testing. Use clearly labelled test listings and agree with testers that they must not send money or share sensitive information.

## Feedback template

For every issue, ask the tester to report:

- Tester label (do not publish their personal email).
- Device model and Android version.
- ChuoBasket app version.
- Feature or page.
- Steps to reproduce.
- Expected result.
- Actual result.
- Screenshot or short screen recording, with private information hidden.
- Severity: blocker, major, normal or minor.

## Tracking the 14-day period

Keep a simple private register with columns:

| Tester | Invited | Opted in date/time | Still opted in? | Device/Android | Main issues found |
|---|---|---|---|---|---|
| Tester 01 | | | | | |
| Tester 02 | | | | | |
| Tester 03 | | | | | |
| Tester 04 | | | | | |
| Tester 05 | | | | | |
| Tester 06 | | | | | |
| Tester 07 | | | | | |
| Tester 08 | | | | | |
| Tester 09 | | | | | |
| Tester 10 | | | | | |
| Tester 11 | | | | | |
| Tester 12 | | | | | |

Treat the Play Console closed-testing track and opt-in status as the source of truth; this private table is only a reminder. Do not mark a tester as complete unless they actually opted in and remained opted in.

## After the test

- [ ] Fix all release-blocking and high-impact bugs.
- [ ] Upload a new closed-test AAB and retest affected flows.
- [ ] Confirm at least 12 testers remain opted in for the required continuous period.
- [ ] Apply for production access in Play Console and answer the testing questions truthfully.
- [ ] Wait for Google's production-access decision before planning a public launch.
