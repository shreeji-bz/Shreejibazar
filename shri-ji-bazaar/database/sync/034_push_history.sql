BEGIN;
CREATE TABLE IF NOT EXISTS public.push_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 title text NOT NULL, message text NOT NULL, type text, image text,
 audience text NOT NULL, recipients uuid[] NOT NULL,
 total integer GENERATED ALWAYS AS (cardinality(recipients)) STORED,
 sent integer, failed_ids uuid[], failed integer GENERATED ALWAYS AS (cardinality(failed_ids)) STORED,
 skipped integer, state text NOT NULL DEFAULT 'sending', parent_id uuid REFERENCES public.push_history(id)
);
ALTER TABLE public.push_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_history FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.push_history TO service_role;
CREATE INDEX IF NOT EXISTS push_history_time ON public.push_history(created_at DESC,id);
-- The original inbox RPC inserted the entire audience in a single transaction.
INSERT INTO public.push_history(id,created_at,title,message,type,image,audience,recipients,state)
SELECT min(id::text)::uuid,created_at,title,message,type::text,image,'Previous send',array_agg(distinct user_id),'unknown'
FROM public.notifications WHERE user_id IS NOT NULL AND title IS NOT NULL AND message IS NOT NULL
AND NOT EXISTS (SELECT 1 FROM public.push_history)
GROUP BY created_at,title,message,type,image ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.start_push_history(p_title text,p_message text,p_type text,p_image text,p_users uuid[],p_parent uuid,p_mode text)
RETURNS public.push_history LANGUAGE plpgsql SET search_path=public AS $$
DECLARE rec push_history; ids uuid[];
BEGIN
 IF p_parent IS NOT NULL THEN
   SELECT * INTO STRICT rec FROM push_history WHERE id=p_parent;
   IF rec.state='sending' OR p_mode NOT IN ('all','failed') THEN RAISE EXCEPTION 'Invalid resend'; END IF;
   p_users := CASE WHEN p_mode='failed' THEN rec.failed_ids ELSE rec.recipients END;
   IF coalesce(cardinality(p_users),0)=0 THEN RAISE EXCEPTION 'No recipients'; END IF;
   p_title:=rec.title; p_message:=rec.message; p_type:=rec.type; p_image:=rec.image;
 END IF;
 SELECT array_agg(id ORDER BY id) INTO ids FROM users WHERE p_users IS NULL OR id=ANY(p_users);
 IF ids IS NULL OR (p_parent IS NULL AND p_users IS NOT NULL AND cardinality(ids)<>cardinality(p_users)) THEN
   RAISE EXCEPTION 'Recipient not found';
 END IF;
 IF p_parent IS NULL OR p_mode='all' THEN
   PERFORM send_inbox_notification(p_title,p_message,p_type,ids,p_image);
 END IF;
 INSERT INTO push_history(title,message,type,image,audience,recipients,parent_id)
 VALUES(p_title,p_message,p_type,p_image,CASE WHEN p_parent IS NOT NULL THEN 'Resend '||p_mode WHEN p_users IS NULL THEN 'All users' ELSE 'Selected users' END,ids,p_parent)
 RETURNING * INTO rec;
 RETURN rec;
END;
$$;
REVOKE ALL ON FUNCTION public.start_push_history(text,text,text,text,uuid[],uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.start_push_history(text,text,text,text,uuid[],uuid,text) TO service_role;
COMMIT;
