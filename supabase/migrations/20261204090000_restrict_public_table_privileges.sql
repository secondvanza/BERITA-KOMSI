-- Restrict table privileges independently from RLS.
-- RLS controls rows; SQL grants control which operations a role can attempt.
-- Keep service_role privileges untouched for trusted server-side operations.

begin;

revoke all privileges on all tables in schema public from public, anon, authenticated;

-- Authenticated users may read application data; RLS determines which rows
-- are visible (including draft/editorial rows for authorized staff).
grant select on all tables in schema public to authenticated;

-- Public read surfaces. Existing RLS policies continue to filter rows/columns.
grant select on table
  public.articles,
  public.categories,
  public.tags,
  public.events,
  public.comments,
  public.pages,
  public.site_settings
to anon;

-- Public write surfaces are deliberately limited to anonymous submissions.
grant insert on table
  public.article_views,
  public.comments,
  public.newsletter_subscribers
to anon;

-- Authenticated editorial operations. Existing RLS policies remain the
-- authorization boundary for each row and role.
grant insert, update, delete on table
  public.articles,
  public.categories,
  public.tags,
  public.article_tags,
  public.media,
  public.article_media,
  public.events,
  public.comments,
  public.revisions,
  public.pages,
  public.newsletter_subscribers,
  public.site_settings
to authenticated;

grant insert on table public.article_views to authenticated;
grant insert on table public.activity_logs to authenticated;

-- Profiles are intentionally narrower: profile role changes go through the
-- SECURITY DEFINER admin_set_profile_role() function; self-service updates
-- are not granted here. Admin activation is granted only on the is_active
-- column by the existing hardening migration.
grant select on table public.profiles to authenticated;
grant update (is_active) on table public.profiles to authenticated;

-- No anon UPDATE/DELETE/TRUNCATE grants are reintroduced.
commit;
