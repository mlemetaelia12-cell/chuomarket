# ChuoBasket Quality Audit

**Date:** 8 December 2026  
**Repository:** `mlemetaelia12-cell/chuomarket`  
**Branch reviewed:** `feat/chuobasket-cinematic-refresh`  
**Reviewed source head:** `dbcd54ad26545939072c71d5875708c4319b278e`

## Executive summary

The source review covered authentication, authorization, marketplace listings, user-generated content, uploads, private study materials, growth rewards, Pesapal checkout/callback/IPN, database schema and deployment configuration.

The project has a useful security baseline: Better Auth sessions, database-backed role checks, validation on many write endpoints, per-IP limits on several high-impact routes, private PDF streaming, and provider-side Pesapal transaction verification.

**This is a source-level audit, not production certification.** No live database, R2 bucket, Google Cloud Console, Pesapal account, Vercel environment variables, or production deployment was modified or tested. No migrations were generated or applied. No user records, passwords, or payment data were touched.

## Findings and actions

### P1 — Account deletion could erase financial history

**Evidence:** `src/app/api/admin/route.ts` previously accepted `delete_user`, explicitly deleted the user's `orders`, then deleted the marketplace and Better Auth identities. The UI exposed a permanent-delete action to superadmins.

**Risk:** This permanently removes transaction history and can cascade-delete marketplace content. It is not a safe account-deletion/retention workflow.

**Action taken in this audit:** Disabled the destructive action in the API and removed the delete button from the Admin UI. The UI now explains that deletion is disabled to preserve payment and required records. No database schema change was made. A compliant account deactivation/anonymisation workflow needs a separate design and retention policy.

### P1 — Pesapal reversals do not currently revoke completed entitlements

**Evidence:** `src/lib/payments/fulfilment.ts` records a reversed provider status on the order. If the order was already completed, the current reversal path does not revoke the subscription, featured period, or boost that may have been granted.

**Risk:** A reversed transaction may leave a paid entitlement active.

**Required follow-up:** Design a reconciliation/reversal process that can identify the exact entitlement created by each order. The current subscription records do not carry a direct order reference in the reviewed fulfilment function, so automatically subtracting time or revoking access could incorrectly affect another valid purchase. Do not patch this by guessing which subscription to remove.

### P1 — Legacy community PDFs may still be publicly accessible

**Evidence:** `src/app/api/community/[id]/download/route.ts` retains a compatibility path for older files stored in the public R2 bucket. The existing deployment-readiness documentation also records that legacy public-bucket PDFs are not retroactively private.

**Risk:** A session-gated download endpoint does not make an object private if its underlying public R2 URL remains accessible.

**Required follow-up:** Inventory old community PDF records, copy them to the private bucket, verify each copy and database reference, then remove public copies only after verification. Confirm the private bucket has public access disabled. This requires owner-controlled R2 access and was not attempted.

### P2 — Growth reward operations are split across multiple database writes

**Evidence:** `src/app/api/growth/daily-login/route.ts`, `src/app/api/growth/referral/route.ts`, `src/app/api/growth/redeem-boost/route.ts`, and `src/app/api/growth/redeem-featured/route.ts`.

**Risk:** A failure between the balance/claim update, reward ledger insert, and entitlement update can leave points or credits deducted/claimed without the matching reward, or leave a reward without its ledger evidence.

**Required follow-up:** Move each multi-step reward operation into a single database-side atomic statement/function, then test concurrent requests and failure cases. This should be accompanied by a reviewed migration and is not changed in this audit.

### P2 — Production Content Security Policy still allows inline scripts

**Evidence:** `next.config.ts` sets production `script-src 'self' 'unsafe-inline'`.

**Risk:** Inline-script allowance weakens CSP protection against some script-injection attacks.

**Required follow-up:** Evaluate a nonce/hash-based CSP compatible with the deployed Next.js runtime and verify all routes in Preview before changing production headers. A quick CSP tightening without browser verification could break the application.

### P2 — Automated test coverage is not established

**Evidence:** `package.json` declares `build`, `lint`, and database scripts, but no test script or test runner is configured.

**Risk:** Payment, authorization, rewards, uploads, and moderation regressions may not be caught automatically.

**Required follow-up:** Add focused automated tests for role boundaries, ownership checks, upload validation, reward idempotency, and Pesapal state transitions. Add end-to-end Preview smoke tests for signup/login, Google OAuth, listing publication, checkout, callback/IPN and mobile navigation.

## Areas reviewed

- Better Auth configuration and Google OAuth gating.
- Middleware origin checks and locale routing.
- Current database role and ban checks in `src/lib/session.ts`, `src/lib/admin.ts`, and `src/lib/marketplace-user.ts`.
- Admin and superadmin API permissions.
- Listing ownership, publishing, sold state, favorites and WhatsApp reveal limits.
- Community posts, private PDF/photo routes and study-material moderation.
- R2 signed upload endpoints and private file verification.
- Pesapal checkout, callback, IPN and fulfilment verification.
- Growth points, referrals, daily claims and redemptions.
- Database schema/migration history and Vercel configuration.

## Verification status

| Check | Result |
|---|---|
| GitHub source inspection | Completed |
| Destructive account deletion disabled in source | Completed in this audit |
| Database migrations/schema changed | No |
| Production database touched | No |
| Existing accounts/passwords modified | No |
| R2 objects migrated/deleted | No |
| Pesapal sandbox/live transactions tested | Not tested |
| Google OAuth end-to-end | Not tested |
| Real browser/mobile QA | Not tested |
| TypeScript/lint/build run in this audit | Not run; source-only GitHub review |
| Production deployment | Not performed |

## Deployment decision

**Do not treat this audit as a production-ready sign-off.** Before production redeployment, review the Pesapal reversal design, migrate legacy public PDFs, confirm Google OAuth redirect URIs and production environment settings, and run TypeScript, lint, build, browser, mobile, and sandbox-payment checks on the exact commit intended for release.

Production was not redeployed as part of this audit.
