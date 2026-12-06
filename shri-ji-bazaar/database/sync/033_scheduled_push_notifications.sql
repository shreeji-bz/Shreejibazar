CREATE TABLE IF NOT EXISTS public.scheduled_push_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  image text,
  frequency text NOT NULL CHECK (frequency IN ('daily', 'weekly')),
  weekday smallint CHECK (weekday BETWEEN 1 AND 7),
  send_time time NOT NULL,
  start_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  end_date date,
  target text NOT NULL DEFAULT 'all' CHECK (target IN ('all', 'users')),
  user_ids uuid[],
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  next_run_at timestamptz NOT NULL,
  last_run_at timestamptz,
  last_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((frequency = 'daily' AND weekday IS NULL) OR (frequency = 'weekly' AND weekday IS NOT NULL)),
  CHECK ((target = 'all') OR (user_ids IS NOT NULL AND cardinality(user_ids) > 0)),
  CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS scheduled_push_due_idx
  ON public.scheduled_push_notifications(next_run_at) WHERE status = 'active';
ALTER TABLE public.scheduled_push_notifications ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_due_push_schedules()
RETURNS SETOF public.scheduled_push_notifications
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.scheduled_push_notifications AS schedule
  SET last_run_at = now(),
      next_run_at = CASE
        WHEN schedule.frequency = 'daily' THEN
          (
            GREATEST(
              schedule.start_date + schedule.send_time,
              (now() AT TIME ZONE 'Asia/Kolkata')::date + schedule.send_time
            ) + interval '1 day'
          ) AT TIME ZONE 'Asia/Kolkata'
        ELSE
          (
            date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata')
            + schedule.send_time
            + (
              (
                schedule.weekday
                - extract(isodow FROM now() AT TIME ZONE 'Asia/Kolkata')::integer
                + 7
              ) % 7
            ) * interval '1 day'
            + interval '7 days'
          ) AT TIME ZONE 'Asia/Kolkata'
      END,
      updated_at = now()
  WHERE schedule.id IN (
    SELECT due.id
    FROM public.scheduled_push_notifications AS due
    WHERE due.status = 'active'
      AND due.next_run_at <= now()
      AND (due.end_date IS NULL OR due.end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
    ORDER BY due.next_run_at
    FOR UPDATE SKIP LOCKED
    LIMIT 100
  )
  RETURNING schedule.*;
$$;
REVOKE ALL ON FUNCTION public.claim_due_push_schedules() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_push_schedules() TO service_role;
