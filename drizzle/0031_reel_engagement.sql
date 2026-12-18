CREATE TABLE product_reel_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES product_reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_likes_reel_user_unique UNIQUE (reel_id, user_id)
);
--> statement-breakpoint
CREATE INDEX product_reel_likes_user_created_idx ON product_reel_likes (user_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE product_reel_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES product_reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_favorites_reel_user_unique UNIQUE (reel_id, user_id)
);
--> statement-breakpoint
CREATE INDEX product_reel_favorites_user_created_idx ON product_reel_favorites (user_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE product_reel_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES product_reels(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  visitor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_views_viewer_check CHECK (
    (user_id IS NOT NULL AND visitor_id IS NULL) OR
    (user_id IS NULL AND visitor_id IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX product_reel_views_reel_user_unique ON product_reel_views (reel_id, user_id) WHERE user_id IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX product_reel_views_reel_visitor_unique ON product_reel_views (reel_id, visitor_id) WHERE user_id IS NULL AND visitor_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX product_reel_views_reel_created_idx ON product_reel_views (reel_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE product_reel_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES product_reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body varchar(500) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_comments_status_check CHECK (status IN ('published', 'removed')),
  CONSTRAINT product_reel_comments_body_check CHECK (char_length(body) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE INDEX product_reel_comments_reel_created_idx ON product_reel_comments (reel_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX product_reel_comments_user_created_idx ON product_reel_comments (user_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE user_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_follows_pair_unique UNIQUE (follower_id, following_id),
  CONSTRAINT user_follows_no_self_check CHECK (follower_id <> following_id)
);
--> statement-breakpoint
CREATE INDEX user_follows_following_created_idx ON user_follows (following_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX user_follows_follower_created_idx ON user_follows (follower_id, created_at DESC);
