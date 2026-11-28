-- Keep referral rewards compatible with the live point ledger constraint.
-- `type` is the ledger direction (credit/debit); referral classification stays
-- in `reference_type`.

CREATE OR REPLACE FUNCTION public.apply_referral_reward(
  p_referrer_id UUID,
  p_referred_user_id UUID,
  p_referral_code TEXT,
  p_reward_points INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_registered_referrer UUID;
  v_existing_reward INTEGER;
  v_balance_before INTEGER;
  v_reward INTEGER := GREATEST(COALESCE(p_reward_points, 0), 0);
BEGIN
  IF p_referrer_id = p_referred_user_id THEN
    RAISE EXCEPTION 'You cannot use your own referral code';
  END IF;

  -- Serialize retries for the same new user, even on schemas without a
  -- historical UNIQUE constraint for the referred account.
  PERFORM pg_advisory_xact_lock(hashtext(p_referred_user_id::TEXT));

  SELECT referred_by INTO v_registered_referrer
  FROM public.users
  WHERE id = p_referred_user_id;
  IF NOT FOUND OR v_registered_referrer IS DISTINCT FROM p_referrer_id THEN
    RAISE EXCEPTION 'Referral code was not used when this account was registered';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = p_referrer_id
      AND UPPER(referral_code) = UPPER(BTRIM(p_referral_code))
  ) THEN
    RAISE EXCEPTION 'Invalid referral code';
  END IF;

  SELECT reward_points INTO v_existing_reward
  FROM public.referrals
  WHERE referred_user_id = p_referred_user_id OR referred_id = p_referred_user_id
  ORDER BY created_at
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'applied', false,
      'rewardPoints', COALESCE(v_existing_reward, 0)
    );
  END IF;

  INSERT INTO public.referrals (
    referrer_id, referred_user_id, referred_id, referral_code,
    points, reward_points, status, completed_at
  ) VALUES (
    p_referrer_id, p_referred_user_id, p_referred_user_id, UPPER(BTRIM(p_referral_code)),
    v_reward, v_reward, 'completed', now()
  );

  IF v_reward > 0 THEN
    UPDATE public.point_wallets
    SET balance = COALESCE(balance, 0) + v_reward,
        total_earned = COALESCE(total_earned, 0) + v_reward,
        updated_at = now()
    WHERE user_id = p_referrer_id
    RETURNING balance - v_reward INTO v_balance_before;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referrer wallet not found';
    END IF;

    INSERT INTO public.point_transactions (
      user_id, type, amount, description, reference_id, reference_type,
      balance_before, balance_after
    ) VALUES (
      p_referrer_id, 'credit', v_reward,
      'Referral reward for code ' || UPPER(BTRIM(p_referral_code)),
      p_referred_user_id, 'referral', v_balance_before, v_balance_before + v_reward
    );
  END IF;

  RETURN jsonb_build_object('applied', true, 'rewardPoints', v_reward);
END;
$$;

REVOKE ALL ON FUNCTION public.apply_referral_reward(UUID, UUID, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_referral_reward(UUID, UUID, TEXT, INTEGER) TO service_role;
