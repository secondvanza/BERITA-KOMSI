-- Public submissions must pass through server-side validation and throttling.
-- The Next.js API routes use SUPABASE_SERVICE_ROLE_KEY server-side; never expose it.
drop policy if exists "Public submit comments" on public.comments;
drop policy if exists "Public subscribe newsletter" on public.newsletter_subscribers;
