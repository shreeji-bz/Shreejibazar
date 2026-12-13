-- Serialize against approval, rejection and complete_withdrawal_with_proof.
CREATE OR REPLACE FUNCTION public.expire_unpaid_withdrawal(
  p_id uuid, p_admin uuid, p_expected_status text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  payment public.payments%ROWTYPE;
BEGIN
  SELECT * INTO payment FROM public.payments WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR payment.type IS DISTINCT FROM 'withdrawal'
     OR payment.status::text IS DISTINCT FROM p_expected_status
     OR payment.status IS NULL OR payment.status NOT IN ('pending','approved') THEN
    RAISE EXCEPTION 'Withdrawal changed or unavailable. Refresh before trying again.';
  END IF;

  -- The balance already includes the hold. Release only the reserved amount.
  PERFORM 1 FROM public.point_wallets WHERE user_id = payment.user_id FOR UPDATE;
  IF NOT FOUND OR payment.amount IS NULL OR payment.amount <= 0 THEN
    RAISE EXCEPTION 'Invalid wallet or withdrawal amount';
  END IF;
  UPDATE public.point_wallets SET pending_withdrawal = pending_withdrawal - payment.amount,
    updated_at = now()
  WHERE user_id = payment.user_id AND pending_withdrawal >= (
    SELECT sum(amount) FROM public.payments
    WHERE user_id = payment.user_id AND type = 'withdrawal' AND status IN ('pending','approved')
  );
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet reservation mismatch. Reconcile unpaid withdrawals before expiring.';
  END IF;
  UPDATE public.payments SET status = 'expired', processed_by = p_admin,
    admin_notes = 'Expired by admin', updated_at = now() WHERE id = p_id;
END;
$$;
REVOKE ALL ON FUNCTION public.expire_unpaid_withdrawal(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_unpaid_withdrawal(uuid,uuid,text) TO service_role;

UPDATE public.settings SET value = 'Your withdrawal of {amount} expired. The amount is available in your wallet again.'
WHERE key = 'msg_withdrawal_expired'
AND value = 'Your withdrawal request could not be processed in time. Your {amount} is safe in your wallet. You can request again.';
