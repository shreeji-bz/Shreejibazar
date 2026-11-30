-- Keep wager and round history intact while removing games from active catalogs.
ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_games_not_deleted
  ON public.games (sort_order, name)
  WHERE deleted_at IS NULL;
