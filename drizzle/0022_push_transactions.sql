CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON public.push_subscriptions(user_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.marketplace_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL UNIQUE REFERENCES public.message_conversations(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status varchar(24) NOT NULL DEFAULT 'agreed',
  meeting_place varchar(180),
  meeting_at timestamptz,
  buyer_completed_at timestamptz,
  seller_completed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_transactions_status_check CHECK (status IN ('agreed', 'meeting_arranged', 'completed', 'cancelled')),
  CONSTRAINT marketplace_transactions_participants_check CHECK (buyer_id <> seller_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS marketplace_transactions_buyer_created_idx ON public.marketplace_transactions(buyer_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS marketplace_transactions_seller_created_idx ON public.marketplace_transactions(seller_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS marketplace_transactions_status_updated_idx ON public.marketplace_transactions(status, updated_at DESC);
