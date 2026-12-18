CREATE TABLE IF NOT EXISTS product_reel_watch_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL UNIQUE,
  reel_id uuid NOT NULL REFERENCES product_reels(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  watch_duration_ms integer NOT NULL DEFAULT 0,
  completion boolean NOT NULL DEFAULT false,
  skipped boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_watch_events_duration_check
    CHECK (watch_duration_ms >= 0 AND watch_duration_ms <= 60000)
);

CREATE INDEX IF NOT EXISTS product_reel_watch_events_reel_created_idx
  ON product_reel_watch_events (reel_id, created_at);
CREATE INDEX IF NOT EXISTS product_reel_watch_events_user_created_idx
  ON product_reel_watch_events (user_id, created_at);
