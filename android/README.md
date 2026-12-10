# ChuoBasket Android (Trusted Web Activity)

This directory contains the Bubblewrap configuration for the Android wrapper. The source of truth for product content, sign-in, marketplace features and updates remains the production PWA at https://chuobasket.vercel.app.

## App identity

- Display name: ChuoBasket
- Android application ID: `com.brellcompany.chuobasket`
- Production origin: `https://chuobasket.vercel.app`
- Start path: `/en`
- Version: `1.0.0` (version code `1`)
- Wrapper: Google Chrome Labs Bubblewrap / Trusted Web Activity (TWA)

The application ID is the proposed permanent Play Store identity. Confirm that it is available when creating the app in Play Console. Do not change it after publishing.

## Build prerequisites

Use a computer with:

- Node.js 20 or later
- JDK 17
- Current Android SDK command-line tools, Android platform and build tools
- A reliable internet connection for Bubblewrap and Android SDK downloads

Install Bubblewrap:

```bash
npm install --global @bubblewrap/cli@1.27.0
bubblewrap --version
bubblewrap doctor
```

Use Bubblewrap CLI **1.27.0** for this release build. Its project template includes `compileSdkVersion 36` and `targetSdkVersion 36`; the Google Play target requirement is therefore met when the generated Gradle project is kept at that value. Do not build the upload bundle with an older Bubblewrap-generated project. After `init` or `update`, inspect `android/app/build.gradle` and confirm `targetSdkVersion 36` before building. The Bubblewrap CLI version above pins the release toolchain so a future `latest` version does not silently change the generated project.

Generate the native Android project from the live PWA manifest into a separate folder so this configuration file stays intact:

```bash
cd android
bubblewrap init --manifest="https://chuobasket.vercel.app/manifest.webmanifest" --directory="./native"
```

When prompted, use the identity values above. Then build/update using this checked-in configuration:

```bash
cd native
bubblewrap update --manifest="../twa-manifest.json"
bubblewrap build --manifest="../twa-manifest.json"
```

Bubblewrap should produce a signed APK for device testing and an Android App Bundle (`.aab`) for Play Console. Before release, inspect the generated Android Gradle configuration and make sure `targetSdkVersion` is **36 or higher** (for this pinned Bubblewrap release, confirm it is `36`). Google Play's current policy requires new apps and updates to target Android 16 / API 36 or higher.

## Signing key — important

The Bubblewrap config points to `android.keystore` with alias `chuobasket-upload`. Create it locally when prompted or with the keytool command below:

```bash
keytool -genkeypair -v -keystore android.keystore -alias chuobasket-upload -keyalg RSA -keysize 2048 -validity 10000
```

- Keep the keystore and both passwords in a secure password manager and an encrypted backup.
- Never upload the keystore, passwords, Play service-account JSON, or signing material to GitHub or send them in chat.
- Do not regenerate the upload key after publishing; losing it can block future updates.
- Enrol in Play App Signing when Play Console offers it. Use the **App signing key certificate SHA-256** shown in Play Console for Digital Asset Links, not an assumed certificate fingerprint.

## Digital Asset Links (required for true fullscreen TWA)

The TWA must prove that the Android package and website belong to the same publisher. After creating the app in Play Console and enrolling in Play App Signing:

1. Copy the **SHA-256 certificate fingerprint** from Play Console → App integrity → App signing key certificate.
2. Create `public/.well-known/assetlinks.json` with one statement using:
   - namespace: `android_app`
   - package_name: `com.brellcompany.chuobasket`
   - sha256_cert_fingerprints: the exact Play App Signing SHA-256 fingerprint
   - relation: `delegate_permission/common.handle_all_urls`
3. Deploy the file so it is publicly available at:
   `https://chuobasket.vercel.app/.well-known/assetlinks.json`
4. Verify the URL returns JSON with HTTP 200 and validate the relationship with Google's Digital Asset Links tooling.

Do not publish a placeholder fingerprint. Until the correct fingerprint is installed and verified, Chrome may show browser UI instead of a trusted fullscreen TWA.

## Release checklist

- [ ] Confirm `com.brellcompany.chuobasket` is available and reserve it in Play Console.
- [ ] Complete the account deletion flow at `https://chuobasket.vercel.app/en/delete-account`.
- [ ] Publish and verify Digital Asset Links.
- [ ] Build a signed APK and AAB; inspect target SDK (36+), version code, package ID and permissions.
- [ ] Test on real Android devices: sign up, sign in, Google sign-in (if enabled), logout, account deletion, listings, messages, uploads, PDF, notifications, offline/poor network and external links.
- [ ] Complete Play Console App content, Data safety, content rating, target audience, privacy policy and store listing.
- [ ] Add real screenshots captured from the app and a 512×512 store icon / feature graphic.
- [ ] Upload the AAB to Internal testing first, invite testers and fix issues.
- [ ] Complete any closed-testing requirement shown by the selected developer-account type.
- [ ] Submit for Google's review only after every disclosure and test is accurate.

## Play listing draft

**Short description**

Buy, sell and connect with students across Tanzania's university campuses.

**Full description**

ChuoBasket brings Tanzania's university communities together in one student-focused marketplace.

Discover products listed by students, compare prices and conditions, and contact sellers directly through ChuoBasket Chat. Find student services, explore campus housing and roommate requests, share learning materials, and connect with other students through community posts.

With ChuoBasket you can:
- Browse student listings across multiple universities.
- Filter products by university and category.
- Save products and contact sellers through in-app chat.
- Share notes and past papers in the student community.
- Discover housing, roommate requests and student services.
- View seller profiles, reviews and verification status.
- Receive useful campus notifications.

ChuoBasket is operated by Brell Company. Users arrange transactions directly with one another. Always inspect products and agree on safe public meeting places before paying.

The app is designed for university and campus communities in Tanzania and supports English and Swahili.

This description is a draft. Confirm every feature, support contact and policy disclosure against the release build before submitting the store listing.
