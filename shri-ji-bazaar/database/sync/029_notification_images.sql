BEGIN;

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS image text;

-- Extend the atomic inbox broadcast RPC to persist an optional public image URL.
DROP FUNCTION IF EXISTS public.send_inbox_notification(text, text, text, uuid[]);

CREATE OR REPLACE FUNCTION public.send_inbox_notification(
  p_title text,
  p_message text,
  p_type text,
  p_users uuid[],
  p_image text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  inserted_count integer;
BEGIN
  INSERT INTO public.notifications(user_id, title, message, type, image)
  SELECT id, p_title, p_message, p_type, p_image
  FROM public.users
  WHERE p_users IS NULL OR id = ANY(p_users);

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  IF inserted_count = 0 OR (p_users IS NOT NULL AND inserted_count <> cardinality(p_users)) THEN
    RAISE EXCEPTION 'Recipient not found';
  END IF;
  RETURN inserted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.send_inbox_notification(text, text, text, uuid[], text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_inbox_notification(text, text, text, uuid[], text)
  TO service_role;

COMMIT;
