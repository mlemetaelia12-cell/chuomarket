CREATE TABLE IF NOT EXISTS product_reel_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES product_reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  feedback_type varchar(32) NOT NULL DEFAULT 'not_interested',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_feedback_type_check CHECK (feedback_type IN ('not_interested')),
  CONSTRAINT product_reel_feedback_user_reel_unique UNIQUE (user_id, reel_id)
);
CREATE INDEX IF NOT EXISTS product_reel_feedback_user_created_idx
  ON product_reel_feedback (user_id, created_at);
