-- Authenticated RLS policies call narrowly granted helpers in the private schema.
-- Grant schema resolution only; do not expose the schema through the Supabase Data API
-- and do not grant table privileges on private objects.
grant usage on schema private to authenticated;
