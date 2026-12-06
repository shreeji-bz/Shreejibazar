-- Move the saved signup amount into the Bonuses page once.
INSERT INTO public.bonuses (name, slug, description, points, type, status)
SELECT 'Welcome bonus', 'welcome-signup-settings', 'Credited once on registration',
       CASE WHEN value ~ '^[0-9]{1,9}$' THEN value::integer ELSE 0 END,
       'signup',
       CASE WHEN value ~ '^[0-9]{1,9}$' AND value <> '0' THEN 'active' ELSE 'inactive' END
FROM public.settings
WHERE key = 'signup_bonus_points'
ON CONFLICT (slug) DO NOTHING;

DELETE FROM public.settings WHERE key = 'signup_bonus_points';
