CREATE TABLE product_reels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  object_key varchar(500) NOT NULL UNIQUE,
  caption varchar(180) NOT NULL DEFAULT '',
  status varchar(16) NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reels_status_check
    CHECK (status IN ('published', 'hidden', 'removed'))
);
--> statement-breakpoint
CREATE INDEX product_reels_feed_idx ON product_reels (status, created_at DESC);
--> statement-breakpoint
CREATE INDEX product_reels_owner_created_idx ON product_reels (owner_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX product_reels_listing_idx ON product_reels (listing_id);
