BEGIN;

-- Game Rates stores payout multipliers per ₹1. Admin inputs display payout
-- per ₹10, so the requested values (97 / 97 / 970) are stored as 9.7 / 9.7 / 97.
-- Only migrate missing values and known previous defaults; retain custom rates.
DO $$
DECLARE
  game_row record;
  config_key text;
  raw_value text;
  config jsonb;
  rates jsonb;
  rate_row record;
  current_rate text;
BEGIN
  FOR game_row IN SELECT slug FROM public.games LOOP
    config_key := 'play_config.' || game_row.slug;
    SELECT value INTO raw_value FROM public.settings WHERE key = config_key;
    BEGIN
      config := coalesce(raw_value::jsonb, '{}'::jsonb);
      IF jsonb_typeof(config) <> 'object' THEN config := '{}'::jsonb; END IF;
    EXCEPTION WHEN OTHERS THEN
      config := '{}'::jsonb;
    END;

    rates := coalesce(config->'multipliers', config->'payoutMultipliers', config->'rates', '{}'::jsonb);
    IF jsonb_typeof(rates) <> 'object' THEN rates := '{}'::jsonb; END IF;

    FOR rate_row IN
      SELECT * FROM (VALUES
        ('single',   '9',   '9.7'),
        ('bahar',    '9',   '9.7'),
        ('jodi',     '90',  '97'),
        ('jodi',     '96',  '97'),
        ('crossing', '9',   '9.7'),
        ('double',   '18',  '18'),
        ('panel',    '150', '150'),
        ('palti',    '90',  '90')
      ) AS defaults(play_type, old_default, new_default)
    LOOP
      -- Don't apply the two Jodi transitions twice.
      IF rate_row.play_type = 'jodi' AND rate_row.old_default = '90'
         AND rates->>'jodi' = '96' THEN
        CONTINUE;
      END IF;
      current_rate := coalesce(
        rates->>rate_row.play_type,
        config->>(rate_row.play_type || 'Multiplier'),
        config->>rate_row.play_type
      );
      IF current_rate IS NULL OR current_rate = rate_row.old_default THEN
        rates := jsonb_set(rates, ARRAY[rate_row.play_type], to_jsonb(rate_row.new_default::numeric), true);
      END IF;
    END LOOP;

    config := jsonb_set(config, '{multipliers}', rates, true);
    INSERT INTO public.settings(key, value, type)
    VALUES (config_key, config::text, 'json')
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
  END LOOP;
END $$;

COMMIT;
