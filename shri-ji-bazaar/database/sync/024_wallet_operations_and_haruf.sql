BEGIN;
INSERT INTO public.settings (key,value,type) VALUES ('min_withdrawal_amount','480','number')
ON CONFLICT (key) DO UPDATE SET value='480' WHERE settings.value='100';
INSERT INTO public.settings (key,value,type) VALUES ('andar_position','first','string')
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.wagers ADD COLUMN IF NOT EXISTS haruf_position text CHECK (haruf_position IN ('first','last'));
ALTER TABLE public.wagers DROP CONSTRAINT IF EXISTS wagers_play_type_check;
ALTER TABLE public.wagers ADD CONSTRAINT wagers_play_type_check
 CHECK (play_type IN ('single','jodi','panel','double','crossing','palti','bahar'));

-- Record the completed manual payment, wallet change and ledger entry together.
CREATE OR REPLACE FUNCTION public.admin_wallet_payment(p_id uuid,p_admin uuid,p_user uuid,p_kind text,p_amount integer,p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE w public.point_wallets; existing public.payments; delta integer;
BEGIN
 IF p_kind NOT IN ('deposit','withdrawal') OR p_amount IS NULL OR p_amount <= 0 OR nullif(trim(p_reason),'') IS NULL THEN
   RAISE EXCEPTION 'Enter a positive amount and reason';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 SELECT * INTO existing FROM payments WHERE id=p_id;
 IF FOUND THEN
   IF existing.user_id=p_user AND existing.processed_by=p_admin AND existing.type=p_kind AND existing.amount=p_amount AND existing.admin_notes=p_reason THEN RETURN p_id; END IF;
   RAISE EXCEPTION 'Payment reference already used';
 END IF;
 SELECT * INTO STRICT w FROM point_wallets WHERE user_id=p_user FOR UPDATE;
 IF p_kind='withdrawal' AND w.balance-coalesce(w.pending_withdrawal,0)<p_amount THEN RAISE EXCEPTION 'Insufficient available balance'; END IF;
 delta := CASE WHEN p_kind='deposit' THEN p_amount ELSE -p_amount END;
 INSERT INTO payments(id,user_id,processed_by,type,amount,method,provider,status,admin_notes,balance_before,balance_after,completed_at,approved_at)
 VALUES(p_id,p_user,p_admin,p_kind,p_amount,'admin','manual',CASE WHEN p_kind='withdrawal' THEN 'approved' ELSE 'completed' END,p_reason,w.balance,w.balance+delta,now(),now());
 UPDATE point_wallets SET balance=balance+delta,total_earned=coalesce(total_earned,0)+greatest(delta,0),
 total_spent=coalesce(total_spent,0)+greatest(-delta,0),updated_at=now() WHERE id=w.id;
 INSERT INTO point_transactions(user_id,type,amount,description,reference_type,reference_id,balance_before,balance_after)
 VALUES(p_user,CASE WHEN delta>0 THEN 'credit' ELSE 'debit' END,delta,p_reason,p_kind,p_id,w.balance,w.balance+delta);
 RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.admin_wallet_payment(uuid,uuid,uuid,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_wallet_payment(uuid,uuid,uuid,text,integer,text) TO service_role;
COMMIT;
