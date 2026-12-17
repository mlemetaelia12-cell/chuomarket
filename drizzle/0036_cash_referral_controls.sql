CREATE TABLE IF NOT EXISTS referral_campaign_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  reward_tsh integer NOT NULL DEFAULT 500,
  updated_by text REFERENCES auth_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_campaign_settings_reward_check CHECK (reward_tsh BETWEEN 1 AND 100000000)
);
--> statement-breakpoint
INSERT INTO referral_campaign_settings (id, reward_tsh)
VALUES (1, 500)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
ALTER TABLE referral_attributions
  ADD COLUMN IF NOT EXISTS review_note varchar(500),
  ADD COLUMN IF NOT EXISTS reviewed_by text REFERENCES auth_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chuobasket_qualify_cash_referral(p_user_id uuid, p_reason varchar)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE referral_attributions AS attribution
  SET status = 'qualified',
      reward_tsh = settings.reward_tsh,
      qualification_reason = left(p_reason, 240),
      qualified_at = COALESCE(attribution.qualified_at, now()),
      updated_at = now()
  FROM referral_ambassadors AS ambassador,
       users AS referred_user,
       referral_campaign_settings AS settings
  WHERE attribution.ambassador_id = ambassador.id
    AND attribution.referred_user_id = p_user_id
    AND referred_user.id = attribution.referred_user_id
    AND referred_user.role = 'user'
    AND referred_user.banned = false
    AND settings.id = 1
    AND attribution.status = 'pending';
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chuobasket_cash_referral_qualifying_reason(p_user_id uuid)
RETURNS varchar LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM referral_attributions attribution
      JOIN listings listing ON listing.owner_id = attribution.referred_user_id
      JOIN listing_images image ON image.listing_id = listing.id
      WHERE attribution.referred_user_id = p_user_id
        AND attribution.status = 'pending'
        AND listing.status = 'published'
    ) THEN 'Published a real listing with at least one image'
    WHEN EXISTS (
      SELECT 1
      FROM referral_attributions attribution
      JOIN chat_messages enquiry
        ON enquiry.sender_id = attribution.referred_user_id
      JOIN chat_messages reply
        ON reply.conversation_id = enquiry.conversation_id
       AND reply.sender_id <> enquiry.sender_id
      WHERE attribution.referred_user_id = p_user_id
        AND attribution.status = 'pending'
        AND enquiry.kind = 'text'
        AND length(trim(COALESCE(enquiry.body, ''))) >= 20
        AND enquiry.deleted_at IS NULL
        AND enquiry.created_at >= attribution.attributed_at
        AND reply.deleted_at IS NULL
        AND reply.created_at >= enquiry.created_at
        AND reply.created_at >= attribution.attributed_at
    ) THEN 'Sent a meaningful product enquiry and received a reply'
    ELSE NULL
  END
$$;
