-- Manual withdrawal payout lifecycle.
-- Approval leaves the reserved wallet amount untouched. The admin calls the
-- completion RPC only after sending the payout and recording its UTR or proof.

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS settlement_utr_number TEXT,
  ADD COLUMN IF NOT EXISTS settlement_proof_path TEXT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'withdrawal-settlement-proofs',
  'withdrawal-settlement-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

CREATE OR REPLACE FUNCTION public.complete_withdrawal_with_proof(
  p_payment_id UUID,
  p_processed_by UUID DEFAULT NULL,
  p_settlement_utr TEXT DEFAULT NULL,
  p_settlement_proof_path TEXT DEFAULT NULL,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments;
  v_utr TEXT := NULLIF(trim(p_settlement_utr), '');
  v_proof TEXT := NULLIF(trim(p_settlement_proof_path), '');
BEGIN
  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found';
  END IF;
  IF v_payment.type <> 'withdrawal' THEN
    RAISE EXCEPTION 'Payment is not a withdrawal';
  END IF;
  IF v_payment.status <> 'approved' THEN
    RAISE EXCEPTION 'Withdrawal must be approved before it can be completed';
  END IF;
  IF v_utr IS NULL AND v_proof IS NULL THEN
    RAISE EXCEPTION 'A UTR number or transfer proof is required';
  END IF;

  -- This RPC and the payment state update run in one transaction. Any failure
  -- rolls back both the wallet debit and the completion status.
  PERFORM public.settle_withdrawal_points(
    v_payment.user_id,
    v_payment.amount,
    v_payment.id,
    'Withdrawal paid manually'
  );

  UPDATE public.payments
  SET status = 'completed',
      processed_by = COALESCE(p_processed_by, processed_by),
      settlement_utr_number = v_utr,
      settlement_proof_path = v_proof,
      admin_notes = COALESCE(NULLIF(trim(p_admin_notes), ''), admin_notes),
      completed_at = now(),
      updated_at = now()
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  RETURN v_payment;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_withdrawal_with_proof(UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_withdrawal_with_proof(UUID, UUID, TEXT, TEXT, TEXT) TO service_role;
