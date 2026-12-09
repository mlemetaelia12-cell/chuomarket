-- Founding launch offer: first 100 eligible ordinary accounts receive up to five free listings in total.
CREATE TABLE public.launch_offer_campaigns (
  code varchar(64) PRIMARY KEY,
  max_users integer NOT NULL CHECK (max_users > 0),
  free_listings_per_user integer NOT NULL CHECK (free_listings_per_user > 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE public.launch_offer_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_code varchar(64) NOT NULL REFERENCES public.launch_offer_campaigns(code) ON DELETE RESTRICT,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  slot_number integer NOT NULL,
  free_listings_used integer NOT NULL DEFAULT 0 CHECK (free_listings_used >= 0 AND free_listings_used <= 5),
  enrolled_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX launch_offer_enrollments_campaign_user_unique
  ON public.launch_offer_enrollments(campaign_code, user_id);
CREATE UNIQUE INDEX launch_offer_enrollments_campaign_slot_unique
  ON public.launch_offer_enrollments(campaign_code, slot_number);
CREATE INDEX launch_offer_enrollments_user_idx
  ON public.launch_offer_enrollments(user_id);
--> statement-breakpoint
INSERT INTO public.launch_offer_campaigns (code, max_users, free_listings_per_user, active)
VALUES ('founding-100', 100, 5, true);
--> statement-breakpoint
-- Count the existing eligible accounts as the first members, oldest account first.
-- Existing lifetime-free usage is carried forward rather than reset.
WITH eligible_users AS (
  SELECT
    u.id,
    CASE
      WHEN u.free_listing_claimed
        OR EXISTS (
          SELECT 1
          FROM public.listings l
          WHERE l.owner_id = u.id
            AND l.is_free_lifetime = true
        )
      THEN 1
      ELSE 0
    END AS already_used,
    row_number() OVER (ORDER BY u.created_at ASC, u.id ASC)::integer AS slot_number
  FROM public.users u
  WHERE u.role = 'user'
    AND u.banned = false
  ORDER BY u.created_at ASC, u.id ASC
  LIMIT 100
)
INSERT INTO public.launch_offer_enrollments (
  campaign_code, user_id, slot_number, free_listings_used
)
SELECT 'founding-100', id, slot_number, LEAST(already_used, 5)
FROM eligible_users;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.enroll_launch_offer_user()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_max_users integer;
  v_enrolled_count integer;
  v_already_used integer;
BEGIN
  IF NEW.role <> 'user' OR NEW.banned THEN
    RETURN NEW;
  END IF;

  -- Serialise all sign-ups against the campaign row so slot 100 cannot be oversubscribed.
  SELECT max_users
  INTO v_max_users
  FROM public.launch_offer_campaigns
  WHERE code = 'founding-100'
    AND active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.launch_offer_enrollments e
    WHERE e.campaign_code = 'founding-100'
      AND e.user_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  SELECT count(*)::integer
  INTO v_enrolled_count
  FROM public.launch_offer_enrollments
  WHERE campaign_code = 'founding-100';

  IF v_enrolled_count >= v_max_users THEN
    RETURN NEW;
  END IF;

  v_already_used := CASE WHEN NEW.free_listing_claimed THEN 1 ELSE 0 END;

  INSERT INTO public.launch_offer_enrollments (
    campaign_code, user_id, slot_number, free_listings_used
  )
  VALUES (
    'founding-100', NEW.id, v_enrolled_count + 1, LEAST(v_already_used, 5)
  )
  ON CONFLICT (campaign_code, user_id) DO NOTHING;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS users_enroll_launch_offer ON public.users;
CREATE TRIGGER users_enroll_launch_offer
AFTER INSERT OR UPDATE OF role, banned ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.enroll_launch_offer_user();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.publish_marketplace_listing(
  p_user_id uuid,
  p_listing_id uuid,
  p_mode text
)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_free_claimed boolean;
  v_has_active_plan boolean := false;
  v_listing_limit integer;
  v_published_count bigint;
  v_draft_id uuid;
  v_offer_used integer := 0;
  v_offer_limit integer := 0;
  v_has_launch_offer boolean := false;
BEGIN
  IF p_mode NOT IN ('free', 'plan') THEN
    RETURN 'invalid_mode';
  END IF;

  -- Serialise publishing requests for this account.
  SELECT free_listing_claimed
  INTO v_free_claimed
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'user_not_found';
  END IF;

  -- Bring this seller's listing statuses up to date.
  PERFORM public.sync_subscription_listings(p_user_id);

  SELECT id
  INTO v_draft_id
  FROM public.listings
  WHERE id = p_listing_id
    AND owner_id = p_user_id
    AND status = 'draft'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'draft_not_found';
  END IF;

  -- Find the subscription active right now.
  SELECT p.listing_limit
  INTO v_listing_limit
  FROM public.subscriptions AS s
  INNER JOIN public.plans AS p
    ON p.id = s.plan_id
  WHERE s.user_id = p_user_id
    AND s.starts_at <= now()
    AND s.subscription_until > now()
  ORDER BY
    s.starts_at DESC,
    s.created_at DESC,
    s.id DESC
  LIMIT 1;

  v_has_active_plan := FOUND;

  -- Lock this member's campaign counter before checking the allowance.
  SELECT e.free_listings_used, c.free_listings_per_user
  INTO v_offer_used, v_offer_limit
  FROM public.launch_offer_enrollments AS e
  INNER JOIN public.launch_offer_campaigns AS c
    ON c.code = e.campaign_code
  WHERE e.campaign_code = 'founding-100'
    AND e.user_id = p_user_id
  FOR UPDATE OF e;

  v_has_launch_offer := FOUND;

  -- FREE LISTING PUBLISHING
  IF p_mode = 'free' THEN
    IF v_has_launch_offer THEN
      IF v_offer_used >= v_offer_limit THEN
        RETURN 'free_listing_used';
      END IF;

      -- Preserve the existing combined limit when the seller currently has a plan.
      IF v_has_active_plan AND v_listing_limit IS NOT NULL THEN
        SELECT count(*)
        INTO v_published_count
        FROM public.listings
        WHERE owner_id = p_user_id
          AND status = 'published';

        IF v_published_count >= v_listing_limit THEN
          RETURN 'listing_limit_reached';
        END IF;
      END IF;

      UPDATE public.listings
      SET status = 'published',
          plan_hidden = false,
          is_free_lifetime = true,
          updated_at = now()
      WHERE id = p_listing_id
        AND owner_id = p_user_id
        AND status = 'draft';

      IF NOT FOUND THEN
        RETURN 'draft_not_found';
      END IF;

      UPDATE public.launch_offer_enrollments
      SET free_listings_used = free_listings_used + 1
      WHERE campaign_code = 'founding-100'
        AND user_id = p_user_id
        AND free_listings_used < v_offer_limit;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Launch offer allowance could not be consumed';
      END IF;

      UPDATE public.users
      SET free_listing_claimed = true,
          updated_at = now()
      WHERE id = p_user_id;

      RETURN 'published';
    END IF;

    -- Accounts outside the first-100 cohort keep the standard one-time free listing.
    IF v_free_claimed
       OR EXISTS (
         SELECT 1
         FROM public.listings
         WHERE owner_id = p_user_id
           AND is_free_lifetime = true
       ) THEN
      UPDATE public.users
      SET free_listing_claimed = true,
          updated_at = now()
      WHERE id = p_user_id;

      RETURN 'free_listing_used';
    END IF;

    IF v_has_active_plan AND v_listing_limit IS NOT NULL THEN
      SELECT count(*)
      INTO v_published_count
      FROM public.listings
      WHERE owner_id = p_user_id
        AND status = 'published';

      IF v_published_count >= v_listing_limit THEN
        RETURN 'listing_limit_reached';
      END IF;
    END IF;

    UPDATE public.users
    SET free_listing_claimed = true,
        updated_at = now()
    WHERE id = p_user_id
      AND free_listing_claimed = false;

    IF NOT FOUND THEN
      RETURN 'free_listing_used';
    END IF;

    UPDATE public.listings
    SET status = 'published',
        plan_hidden = false,
        is_free_lifetime = true,
        updated_at = now()
    WHERE id = p_listing_id
      AND owner_id = p_user_id
      AND status = 'draft';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Free listing could not be published';
    END IF;

    RETURN 'published';
  END IF;

  -- PAID PLAN PUBLISHING remains unchanged.
  IF NOT v_has_active_plan THEN
    RETURN 'subscription_required';
  END IF;

  SELECT count(*)
  INTO v_published_count
  FROM public.listings
  WHERE owner_id = p_user_id
    AND status = 'published';

  IF v_listing_limit IS NOT NULL
     AND v_published_count >= v_listing_limit THEN
    RETURN 'listing_limit_reached';
  END IF;

  UPDATE public.listings
  SET status = 'published',
      plan_hidden = false,
      is_free_lifetime = false,
      updated_at = now()
  WHERE id = p_listing_id
    AND owner_id = p_user_id
    AND status = 'draft';

  IF NOT FOUND THEN
    RETURN 'draft_not_found';
  END IF;

  RETURN 'published';
END;
$$;
