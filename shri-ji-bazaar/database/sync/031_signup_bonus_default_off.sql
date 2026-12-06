-- Remove the legacy seed default while preserving custom signup rates.
INSERT INTO public.settings (key, value, type)
VALUES ('signup_bonus_points', '0', 'number')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
WHERE settings.value = '50';
