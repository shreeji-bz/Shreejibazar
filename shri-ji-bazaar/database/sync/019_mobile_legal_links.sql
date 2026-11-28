-- Settings links consumed by the mobile Terms & Conditions and Privacy Policy rows.
INSERT INTO public.settings (key, value, type, description) VALUES
  ('terms_url', '', 'string', 'Public Terms & Conditions URL opened by the mobile app'),
  ('privacy_url', '', 'string', 'Public Privacy Policy URL opened by the mobile app')
ON CONFLICT (key) DO NOTHING;
