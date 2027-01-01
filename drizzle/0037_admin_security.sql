CREATE TABLE IF NOT EXISTS "admin_two_factor" (
  "auth_user_id" text PRIMARY KEY NOT NULL,
  "secret_encrypted" text NOT NULL,
  "confirmed_at" timestamp with time zone,
  "recovery_hashes" text[] DEFAULT '{}'::text[] NOT NULL,
  "last_used_step" integer,
  "failed_attempts" integer DEFAULT 0 NOT NULL,
  "locked_until" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_two_factor_sessions" (
  "session_id" text PRIMARY KEY NOT NULL,
  "auth_user_id" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_audit_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "actor_auth_user_id" text NOT NULL,
  "actor_username" text,
  "actor_role" text NOT NULL,
  "action" text NOT NULL,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_audit_log_created_idx" ON "admin_audit_log" ("created_at" DESC);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.forbid_admin_audit_log_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_log is append-only';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS admin_audit_log_append_only ON "admin_audit_log";
--> statement-breakpoint
CREATE TRIGGER admin_audit_log_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON "admin_audit_log"
FOR EACH STATEMENT
EXECUTE FUNCTION public.forbid_admin_audit_log_change();
