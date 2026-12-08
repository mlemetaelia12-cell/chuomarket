CREATE TABLE IF NOT EXISTS legal_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  terms_version varchar(40) NOT NULL,
  privacy_version varchar(40) NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS legal_acceptances_user_idx ON legal_acceptances(user_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS legal_acceptances_versions_idx ON legal_acceptances(terms_version, privacy_version);
