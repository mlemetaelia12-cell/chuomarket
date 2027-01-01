# Stage 1: admin safety

## What changed
- Admins and superadmins need a code from an authenticator app (two-step sign-in) for admin pages and APIs. It lasts 12 hours per sign-in.
- Admin actions are written to `admin_audit_log`, which the database refuses to edit or delete. Superadmins see the latest 100.
- Admins can no longer set another user's password. The sign-in library's `/api/auth/admin/*` endpoints are closed.
- "Remove listing" now hides the listing and keeps it. There is no button to restore it yet.

## Release order
1. Back up the database (or create a Neon branch).
2. Run `drizzle/0037_admin_security.sql` in the Neon SQL editor. It only adds tables and can be run twice.
3. Deploy.
4. Each admin signs in, opens /superadmin or /admin, sets up two-step sign-in and saves the recovery codes.
   Do this straight away: until an admin has set it up, whoever knows their password could.

## If someone is locked out
- An admin: a superadmin presses "Reset two-step sign-in" in user management.
- A superadmin without recovery codes: delete their row from `admin_two_factor` in the database.
- Changing `BETTER_AUTH_SECRET` means every admin has to be reset the same way.

## Not covered
- There is no self-service "forgot password". A user who forgets their password currently has no way back in.
