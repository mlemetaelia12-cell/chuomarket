CREATE TABLE IF NOT EXISTS referral_ambassadors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  code varchar(16) NOT NULL UNIQUE,
  status varchar(16) NOT NULL DEFAULT 'active',
  reward_tsh integer NOT NULL DEFAULT 500,
  created_by text REFERENCES auth_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_ambassadors_status_check CHECK (status IN ('active', 'suspended')),
  CONSTRAINT referral_ambassadors_reward_check CHECK (reward_tsh > 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS referral_attributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ambassador_id uuid NOT NULL REFERENCES referral_ambassadors(id) ON DELETE RESTRICT,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  status varchar(16) NOT NULL DEFAULT 'pending',
  reward_tsh integer NOT NULL DEFAULT 0,
  qualification_reason varchar(240),
  attributed_at timestamptz NOT NULL DEFAULT now(),
  qualified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_attributions_status_check CHECK (status IN ('pending', 'qualified', 'on_hold', 'rejected')),
  CONSTRAINT referral_attributions_reward_check CHECK (reward_tsh >= 0),
  CONSTRAINT referral_attributions_qualified_check CHECK ((status <> 'qualified') OR (reward_tsh > 0 AND qualified_at IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS referral_attributions_ambassador_status_idx
  ON referral_attributions (ambassador_id, status, created_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS referral_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ambassador_id uuid NOT NULL REFERENCES referral_ambassadors(id) ON DELETE RESTRICT,
  amount_tsh integer NOT NULL,
  payment_method varchar(32) NOT NULL,
  transaction_reference varchar(120) NOT NULL UNIQUE,
  note varchar(500),
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by text NOT NULL REFERENCES auth_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_payouts_amount_check CHECK (amount_tsh > 0),
  CONSTRAINT referral_payouts_method_check CHECK (payment_method IN ('mpesa', 'tigopesa', 'airtelmoney', 'halopesa', 'bank', 'cash', 'other'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS referral_payouts_ambassador_paid_idx
  ON referral_payouts (ambassador_id, paid_at DESC);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chuobasket_qualify_cash_referral(p_user_id uuid, p_reason varchar)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE referral_attributions AS attribution
  SET status = 'qualified',
      reward_tsh = ambassador.reward_tsh,
      qualification_reason = left(p_reason, 240),
      qualified_at = COALESCE(attribution.qualified_at, now()),
      updated_at = now()
  FROM referral_ambassadors AS ambassador, users AS referred_user
  WHERE attribution.ambassador_id = ambassador.id
    AND attribution.referred_user_id = p_user_id
    AND referred_user.id = attribution.referred_user_id
    AND ambassador.status = 'active'
    AND referred_user.role = 'user'
    AND referred_user.banned = false
    AND attribution.status = 'pending';
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chuobasket_cash_referral_listing_qualified()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'published'
     AND EXISTS (SELECT 1 FROM listing_images image WHERE image.listing_id = NEW.id) THEN
    PERFORM chuobasket_qualify_cash_referral(NEW.owner_id, 'Published a real listing with at least one image');
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS chuobasket_cash_referral_listing_trigger ON listings;
--> statement-breakpoint
CREATE TRIGGER chuobasket_cash_referral_listing_trigger
AFTER INSERT OR UPDATE OF status ON listings
FOR EACH ROW EXECUTE FUNCTION chuobasket_cash_referral_listing_qualified();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chuobasket_cash_referral_listing_image_qualified()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE listing_owner uuid;
BEGIN
  SELECT listing.owner_id INTO listing_owner
  FROM listings AS listing
  WHERE listing.id = NEW.listing_id AND listing.status = 'published';
  IF listing_owner IS NOT NULL THEN
    PERFORM chuobasket_qualify_cash_referral(listing_owner, 'Published a real listing with at least one image');
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS chuobasket_cash_referral_listing_image_trigger ON listing_images;
--> statement-breakpoint
CREATE TRIGGER chuobasket_cash_referral_listing_image_trigger
AFTER INSERT ON listing_images
FOR EACH ROW EXECUTE FUNCTION chuobasket_cash_referral_listing_image_qualified();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chuobasket_cash_referral_replied_chat_qualified()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE referred_user uuid;
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN RETURN NEW; END IF;
  SELECT message.sender_id INTO referred_user
  FROM chat_messages AS message
  JOIN referral_attributions AS attribution ON attribution.referred_user_id = message.sender_id
  WHERE message.conversation_id = NEW.conversation_id
    AND message.sender_id <> NEW.sender_id
    AND message.kind = 'text'
    AND length(trim(COALESCE(message.body, ''))) >= 20
    AND message.deleted_at IS NULL
    AND message.created_at >= attribution.attributed_at
    AND NEW.created_at >= attribution.attributed_at
    AND attribution.status = 'pending'
  ORDER BY message.created_at ASC
  LIMIT 1;
  IF referred_user IS NOT NULL THEN
    PERFORM chuobasket_qualify_cash_referral(referred_user, 'Sent a meaningful product enquiry and received a reply');
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS chuobasket_cash_referral_chat_trigger ON chat_messages;
--> statement-breakpoint
CREATE TRIGGER chuobasket_cash_referral_chat_trigger
AFTER INSERT ON chat_messages
FOR EACH ROW WHEN (NEW.kind IN ('text', 'image', 'product', 'audio'))
EXECUTE FUNCTION chuobasket_cash_referral_replied_chat_qualified();
