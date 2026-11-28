-- Atomically approve a pending deposit and credit its wallet exactly once.
-- Apply this migration to Supabase before deploying the matching backend.

CREATE OR REPLACE FUNCTION public.approve_deposit_and_credit_wallet(
  p_payment_id UUID,
  p_processed_by UUID DEFAULT NULL,
  p_admin_notes TEXT DEFAULT NULL,
  p_gateway_txn_id TEXT DEFAULT NULL
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments;
  v_wallet public.point_wallets;
  v_balance_before INTEGER;
BEGIN
  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;
  IF v_payment.type <> 'deposit' THEN
    RAISE EXCEPTION 'Payment is not a deposit';
  END IF;
  -- Duplicate gateway webhooks are safe: a completed payment never credits again.
  IF v_payment.status = 'completed' THEN
    RETURN v_payment;
  END IF;
  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Payment is not pending';
  END IF;
  IF COALESCE(v_payment.amount, 0) <= 0 THEN
    RAISE EXCEPTION 'Deposit amount must be greater than zero';
  END IF;

  SELECT * INTO v_wallet
  FROM public.point_wallets
  WHERE user_id = v_payment.user_id
  ORDER BY created_at
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found for deposit user';
  END IF;

  v_balance_before := COALESCE(v_wallet.balance, 0);
  UPDATE public.point_wallets
  SET balance = v_balance_before + v_payment.amount,
      total_earned = COALESCE(total_earned, 0) + v_payment.amount,
      updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO public.point_transactions
    (user_id, type, amount, description, reference_id, reference_type, balance_before, balance_after)
  VALUES
    (v_payment.user_id, 'credit', v_payment.amount,
     COALESCE(p_admin_notes, 'Deposit approved'), p_payment_id, 'deposit',
     v_balance_before, v_balance_before + v_payment.amount);

  UPDATE public.payments
  SET status = 'completed',
      processed_by = COALESCE(p_processed_by, processed_by),
      admin_notes = COALESCE(p_admin_notes, admin_notes),
      txn_id = COALESCE(p_gateway_txn_id, txn_id),
      utr_number = COALESCE(p_gateway_txn_id, utr_number),
      approved_at = now(),
      completed_at = now(),
      updated_at = now()
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  RETURN v_payment;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_deposit_and_credit_wallet(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_deposit_and_credit_wallet(UUID, UUID, TEXT, TEXT) TO service_role;
