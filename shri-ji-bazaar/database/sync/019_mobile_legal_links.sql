-- Add the optional metadata column on older live schemas before seeding links.
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS description TEXT;

-- Settings links consumed by the mobile Terms & Conditions and Privacy Policy rows.
INSERT INTO public.settings (key, value, type, description) VALUES
  ('terms_url', '', 'string', 'Public Terms & Conditions URL opened by the mobile app'),
  ('privacy_url', '', 'string', 'Public Privacy Policy URL opened by the mobile app')
ON CONFLICT (key) DO UPDATE
SET description = COALESCE(settings.description, EXCLUDED.description);
