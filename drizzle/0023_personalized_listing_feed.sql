CREATE TABLE public.user_listing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  event_type varchar(16) NOT NULL DEFAULT 'view',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_listing_events_type_check CHECK (event_type IN ('view'))
);
--> statement-breakpoint
CREATE INDEX user_listing_events_user_created_idx ON public.user_listing_events(user_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX user_listing_events_listing_created_idx ON public.user_listing_events(listing_id, created_at DESC);
