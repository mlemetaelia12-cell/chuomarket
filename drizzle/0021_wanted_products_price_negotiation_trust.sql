ALTER TABLE seller_verifications ADD COLUMN reviewer_note text;
--> statement-breakpoint
CREATE TABLE wanted_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(140) NOT NULL,
  category listing_category NOT NULL,
  description text NOT NULL,
  min_budget_tsh integer,
  max_budget_tsh integer,
  university_id uuid REFERENCES universities(id) ON DELETE SET NULL,
  preferred_location varchar(180) NOT NULL,
  condition varchar(24) NOT NULL DEFAULT 'any',
  photo_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  deadline_at timestamptz,
  status varchar(20) NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wanted_products_budget_check CHECK (min_budget_tsh IS NULL OR max_budget_tsh IS NULL OR min_budget_tsh <= max_budget_tsh),
  CONSTRAINT wanted_products_condition_check CHECK (condition IN ('any', 'new', 'like_new', 'used', 'refurbished')),
  CONSTRAINT wanted_products_status_check CHECK (status IN ('open', 'negotiating', 'fulfilled', 'cancelled', 'expired'))
);
--> statement-breakpoint
CREATE INDEX wanted_products_status_created_idx ON wanted_products(status, created_at);
--> statement-breakpoint
CREATE INDEX wanted_products_university_status_idx ON wanted_products(university_id, status);
--> statement-breakpoint
CREATE INDEX wanted_products_location_idx ON wanted_products(preferred_location);
--> statement-breakpoint
CREATE INDEX wanted_products_buyer_created_idx ON wanted_products(buyer_id, created_at);
--> statement-breakpoint
CREATE TABLE wanted_product_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES wanted_products(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offered_price_tsh integer NOT NULL,
  condition varchar(24) NOT NULL DEFAULT 'used',
  seller_location varchar(180) NOT NULL,
  details text NOT NULL,
  photo_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status varchar(20) NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wanted_product_offers_price_check CHECK (offered_price_tsh > 0),
  CONSTRAINT wanted_product_offers_status_check CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn')),
  CONSTRAINT wanted_product_offers_condition_check CHECK (condition IN ('new', 'like_new', 'used', 'refurbished')),
  CONSTRAINT wanted_product_offers_request_seller_unique UNIQUE (request_id, seller_id)
);
--> statement-breakpoint
CREATE INDEX wanted_product_offers_request_status_idx ON wanted_product_offers(request_id, status);
--> statement-breakpoint
CREATE INDEX wanted_product_offers_seller_created_idx ON wanted_product_offers(seller_id, created_at);
--> statement-breakpoint
CREATE TABLE wanted_product_saved (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES wanted_products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wanted_product_saved_request_user_unique UNIQUE (request_id, user_id)
);
--> statement-breakpoint
CREATE INDEX wanted_product_saved_user_created_idx ON wanted_product_saved(user_id, created_at);
--> statement-breakpoint
ALTER TABLE message_conversations ALTER COLUMN listing_id DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE message_conversations ADD COLUMN wanted_product_offer_id uuid REFERENCES wanted_product_offers(id) ON DELETE CASCADE;
--> statement-breakpoint
DROP INDEX message_conversations_listing_buyer_unique;
--> statement-breakpoint
CREATE UNIQUE INDEX message_conversations_listing_buyer_unique ON message_conversations(listing_id, buyer_id) WHERE listing_id IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX message_conversations_wanted_offer_buyer_unique ON message_conversations(wanted_product_offer_id, buyer_id) WHERE wanted_product_offer_id IS NOT NULL;
--> statement-breakpoint
ALTER TABLE message_conversations ADD CONSTRAINT message_conversations_subject_check CHECK (
  (listing_id IS NOT NULL AND wanted_product_offer_id IS NULL) OR
  (listing_id IS NULL AND wanted_product_offer_id IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE chat_price_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES message_conversations(id) ON DELETE CASCADE,
  proposer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_tsh integer NOT NULL,
  previous_offer_id uuid REFERENCES chat_price_offers(id) ON DELETE SET NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_price_offers_amount_check CHECK (amount_tsh > 0),
  CONSTRAINT chat_price_offers_participants_check CHECK (proposer_id <> recipient_id),
  CONSTRAINT chat_price_offers_status_check CHECK (status IN ('pending', 'accepted', 'rejected', 'countered'))
);
--> statement-breakpoint
CREATE INDEX chat_price_offers_conversation_created_idx ON chat_price_offers(conversation_id, created_at);
--> statement-breakpoint
CREATE UNIQUE INDEX chat_price_offers_one_pending_per_conversation ON chat_price_offers(conversation_id) WHERE status = 'pending';
