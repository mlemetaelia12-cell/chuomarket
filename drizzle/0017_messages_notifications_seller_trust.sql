CREATE TABLE message_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_conversations_participants_check CHECK (buyer_id <> seller_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX message_conversations_listing_buyer_unique ON message_conversations(listing_id, buyer_id);
--> statement-breakpoint
CREATE INDEX message_conversations_buyer_updated_idx ON message_conversations(buyer_id, updated_at);
--> statement-breakpoint
CREATE INDEX message_conversations_seller_updated_idx ON message_conversations(seller_id, updated_at);
--> statement-breakpoint
CREATE TABLE chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES message_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(20) NOT NULL DEFAULT 'text',
  body text,
  image_url text,
  shared_listing_id uuid REFERENCES listings(id) ON DELETE SET NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_messages_kind_check CHECK (kind IN ('text', 'image', 'product'))
);
--> statement-breakpoint
CREATE INDEX chat_messages_conversation_created_idx ON chat_messages(conversation_id, created_at);
--> statement-breakpoint
CREATE INDEX chat_messages_sender_read_idx ON chat_messages(sender_id, read_at);
--> statement-breakpoint
CREATE TABLE app_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(40) NOT NULL,
  title varchar(140) NOT NULL,
  message varchar(280) NOT NULL,
  href text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX app_notifications_user_created_idx ON app_notifications(user_id, created_at);
--> statement-breakpoint
CREATE INDEX app_notifications_user_read_idx ON app_notifications(user_id, read_at);
--> statement-breakpoint
CREATE TABLE seller_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  status varchar(20) NOT NULL DEFAULT 'pending',
  request_note text,
  reviewer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_verifications_status_check CHECK (status IN ('pending', 'verified', 'rejected'))
);
--> statement-breakpoint
CREATE INDEX seller_verifications_status_created_idx ON seller_verifications(status, created_at);
--> statement-breakpoint
CREATE TABLE seller_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating integer NOT NULL,
  comment varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_reviews_rating_range CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT seller_reviews_not_self CHECK (seller_id <> reviewer_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX seller_reviews_listing_reviewer_unique ON seller_reviews(listing_id, reviewer_id);
--> statement-breakpoint
CREATE INDEX seller_reviews_seller_created_idx ON seller_reviews(seller_id, created_at);
