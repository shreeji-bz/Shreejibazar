BEGIN;
-- Credit the cash wallet, its ledger and the wager in the same transaction.
CREATE OR REPLACE FUNCTION public.settle_cash_wager(p_id uuid, p_result text, p_win boolean, p_amount integer)
RETURNS public.wagers LANGUAGE plpgsql SET search_path=public AS $$
DECLARE bet wagers; wallet point_wallets;
BEGIN
 SELECT * INTO STRICT bet FROM wagers WHERE id=p_id FOR UPDATE;
 IF bet.status NOT IN ('active','pending') THEN
   IF bet.result_text=p_result AND bet.status=(CASE WHEN p_win THEN 'won' ELSE 'lost' END) THEN RETURN bet; END IF;
   RAISE EXCEPTION 'Wager already settled or void';
 END IF;
 IF p_amount IS DISTINCT FROM (CASE WHEN p_win THEN bet.potential_payout ELSE 0 END) THEN RAISE EXCEPTION 'Incorrect payout'; END IF;
 IF p_win THEN
   PERFORM pg_advisory_xact_lock(hashtextextended(bet.user_id::text,0));
   SELECT * INTO wallet FROM point_wallets WHERE user_id=bet.user_id ORDER BY created_at LIMIT 1 FOR UPDATE;
   IF NOT FOUND THEN
     INSERT INTO point_wallets(user_id,balance,total_earned,total_spent)
     VALUES(bet.user_id,p_amount,p_amount,0) RETURNING * INTO wallet;
   ELSE
     UPDATE point_wallets SET balance=balance+p_amount,total_earned=coalesce(total_earned,0)+p_amount,updated_at=now()
     WHERE id=wallet.id RETURNING * INTO wallet;
   END IF;
   INSERT INTO point_transactions(user_id,type,amount,description,reference_type,reference_id,balance_before,balance_after)
   VALUES(bet.user_id,'credit',p_amount,'Winning amount for '||bet.selection,'wager_win',bet.id,wallet.balance-p_amount,wallet.balance);
 END IF;
 UPDATE wagers SET status=CASE WHEN p_win THEN 'won' ELSE 'lost' END,
 result_status=CASE WHEN p_win THEN 'won' ELSE 'lost' END,result_text=p_result,points_won=p_amount,
 settled_at=now(),updated_at=now() WHERE id=p_id RETURNING * INTO bet;
 RETURN bet;
END $$;

CREATE OR REPLACE FUNCTION public.settle_declared_round() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE bet wagers; digits text; win boolean;
BEGIN
 IF TG_OP='UPDATE' AND OLD.status='result_declared' AND (NEW.status<>OLD.status OR NEW.result IS DISTINCT FROM OLD.result)
 AND EXISTS(SELECT 1 FROM wagers WHERE round_id=NEW.id AND status IN ('won','lost')) THEN
   RAISE EXCEPTION 'This round already has settled wagers';
 END IF;
 IF NEW.status<>'result_declared' THEN RETURN NEW; END IF;
 digits:=regexp_replace(coalesce(NEW.result,''),'[^0-9]','','g');
 IF digits='' THEN RAISE EXCEPTION 'A numeric result is required'; END IF;
 FOR bet IN SELECT * FROM wagers WHERE round_id=NEW.id AND status IN ('active','pending') ORDER BY user_id,id FOR UPDATE LOOP
   win:=CASE
    WHEN bet.play_type IN ('single','bahar') AND bet.haruf_position='first' THEN left(digits,1)=bet.selection
    WHEN bet.play_type IN ('single','bahar') AND bet.haruf_position='last' THEN right(digits,1)=bet.selection
    WHEN bet.play_type IN ('single','jodi','double') THEN strpos(digits,bet.selection)>0
    WHEN bet.play_type IN ('crossing','panel') THEN NOT EXISTS(SELECT 1 FROM unnest(string_to_array(bet.selection,NULL)) AS chars(digit) WHERE strpos(digits,digit)=0)
    WHEN bet.play_type='palti' THEN strpos(digits,bet.selection)>0 OR (bet.palti AND strpos(digits,reverse(bet.selection))>0)
    ELSE false END;
   PERFORM settle_cash_wager(bet.id,NEW.result,win,CASE WHEN win THEN bet.potential_payout ELSE 0 END);
 END LOOP;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS settle_declared_round ON public.rounds;
CREATE TRIGGER settle_declared_round AFTER INSERT OR UPDATE OF status,result ON public.rounds
 FOR EACH ROW EXECUTE FUNCTION public.settle_declared_round();

-- Recover declared markets whose pending/active wagers were left unsettled.
UPDATE public.rounds AS market SET result=market.result
WHERE market.status='result_declared' AND market.result ~ '[0-9]'
AND EXISTS (SELECT 1 FROM public.wagers AS bet WHERE bet.round_id=market.id AND bet.status IN ('active','pending'));

CREATE TABLE IF NOT EXISTS public.notification_devices(token text PRIMARY KEY,user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE);
ALTER TABLE public.notification_devices ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS notification_devices_user ON public.notification_devices(user_id);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notification_devices TO service_role;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS message text NOT NULL DEFAULT '';
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS is_read boolean NOT NULL DEFAULT false;
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='body') THEN
   EXECUTE $sql$UPDATE public.notifications SET message=body WHERE message='' AND body IS NOT NULL$sql$;
 END IF;
END $$;
CREATE OR REPLACE FUNCTION public.send_inbox_notification(p_title text,p_message text,p_type text,p_users uuid[])
RETURNS integer LANGUAGE plpgsql SET search_path=public AS $$
DECLARE n integer;
BEGIN
 INSERT INTO notifications(user_id,title,message,type)
 SELECT id,p_title,p_message,p_type FROM users WHERE p_users IS NULL OR id=ANY(p_users);
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n=0 OR (p_users IS NOT NULL AND n<>cardinality(p_users)) THEN RAISE EXCEPTION 'Recipient not found'; END IF;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.settle_cash_wager(uuid,text,boolean,integer),public.send_inbox_notification(text,text,text,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_cash_wager(uuid,text,boolean,integer),public.send_inbox_notification(text,text,text,uuid[]) TO service_role;
COMMIT;
