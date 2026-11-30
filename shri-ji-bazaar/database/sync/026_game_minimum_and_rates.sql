BEGIN;

-- The default minimum bet is ₹5. Preserve a different global value if an
-- administrator already configured one.
INSERT INTO public.settings(key,value,type)
VALUES('min_play_points','5','number')
ON CONFLICT(key) DO UPDATE SET value='5'
WHERE public.settings.value='10';

-- Backfill readable per-game settings while preserving any custom rates.
DO $$
DECLARE game_row record; config_key text; raw_value text; config jsonb; rates jsonb;
BEGIN
  FOR game_row IN SELECT slug FROM public.games LOOP
    config_key := 'play_config.' || game_row.slug;
    SELECT value INTO raw_value FROM public.settings WHERE key=config_key;
    BEGIN
      config := coalesce(raw_value::jsonb, '{}'::jsonb);
      IF jsonb_typeof(config) <> 'object' THEN config := '{}'::jsonb; END IF;
    EXCEPTION WHEN OTHERS THEN
      config := '{}'::jsonb;
    END;

    IF config->>'minStake' IS NULL OR config->>'minStake'='10' THEN
      config := jsonb_set(config,'{minStake}','5'::jsonb,true);
    END IF;
    IF config->>'maxStake' IS NULL THEN
      config := jsonb_set(config,'{maxStake}','1000'::jsonb,true);
    END IF;

    rates := coalesce(config->'multipliers',config->'payoutMultipliers',config->'rates','{}'::jsonb);
    IF jsonb_typeof(rates) <> 'object' THEN rates := '{}'::jsonb; END IF;
    IF rates->>'jodi' IS NULL OR rates->>'jodi'='90' THEN
      rates := jsonb_set(rates,'{jodi}','96'::jsonb,true);
    END IF;
    config := jsonb_set(config,'{multipliers}',rates,true);

    INSERT INTO public.settings(key,value,type)
    VALUES(config_key,config::text,'json')
    ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value;
  END LOOP;
END $$;

COMMIT;
