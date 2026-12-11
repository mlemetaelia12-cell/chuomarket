# ChuoBasket Guardian

A separate operations control plane for ChuoBasket. This app is intentionally isolated from the marketplace runtime.

## Rollout

1. Foundation: dashboard and authenticated uptime probe.
2. Observability: durable incident history, alert deduplication, email/Telegram notifications.
3. Read-only integrations: Vercel deployment/log metadata, Neon health/usage, Cloudflare R2 health/usage.
4. AI diagnosis: classify incidents, correlate logs, produce evidence-backed remediation plans.
5. Controlled autonomy: allowlisted reversible actions in a sandbox or Preview only; verify recovery and roll back on failure.

## Safety invariants

- Never expose provider credentials to the model or browser.
- Never write to ChuoBasket's production database during monitoring.
- No production deployment, schema migration, data deletion, account action, or credential rotation without explicit owner approval.
- Use least-privilege, read-only credentials for monitoring integrations.
- Authenticate cron requests with `GUARDIAN_CRON_SECRET`.
- Store incident records separately from marketplace data.

## Environment

- `CHUOBASKET_URL` (optional; defaults to https://chuobasket.vercel.app)
- `GUARDIAN_CRON_SECRET` (required; generate a long random secret)

The dashboard is a foundation only until integrations, persistent incident storage and alert channels are configured. Do not interpret an empty dashboard as a healthy production check.
