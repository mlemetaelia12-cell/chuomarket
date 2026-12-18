ALTER TABLE public.product_reel_comments
  ADD COLUMN IF NOT EXISTS parent_comment_id uuid
  REFERENCES public.product_reel_comments(id) ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS product_reel_comments_parent_created_idx
  ON public.product_reel_comments (parent_comment_id, created_at DESC)
  WHERE parent_comment_id IS NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.product_reel_comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.product_reel_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reel_comment_likes_comment_user_unique UNIQUE (comment_id, user_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS product_reel_comment_likes_user_created_idx
  ON public.product_reel_comment_likes (user_id, created_at DESC);
