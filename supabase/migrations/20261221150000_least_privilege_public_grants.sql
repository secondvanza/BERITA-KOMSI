-- Apply least-privilege table grants after public submissions were moved
-- behind server-side API routes. RLS remains the row-level authorization layer.
-- Keep private schema usage for authenticated RLS helper resolution.

begin;

revoke all privileges on all tables in schema public from public, anon, authenticated;
revoke all privileges on all sequences in schema public from public, anon, authenticated;

-- The application reads editorial data through authenticated Supabase sessions;
-- RLS policies continue to restrict rows by identity and editorial role.
grant select on all tables in schema public to authenticated;

-- Public website read surfaces. Existing anon RLS policies filter published rows
-- and selected site settings.
grant select on table
  public.articles,
  public.categories,
  public.tags,
  public.article_tags,
  public.events,
  public.comments,
  public.pages,
  public.site_settings
to anon;

-- Article view tracking is still written directly by public readers and is
-- constrained by the existing published-article INSERT policy.
grant insert on table public.article_views to anon, authenticated;

-- Authenticated editorial CRUD, with RLS policies as the authorization boundary.
grant insert, update, delete on table
  public.articles,
  public.categories,
  public.tags,
  public.article_tags,
  public.media,
  public.article_media,
  public.events,
  public.revisions,
  public.pages,
  public.site_settings
to authenticated;

-- Comment moderation is update-only under the current RLS policy.
grant update on table public.comments to authenticated;

-- Newsletter management is restricted to editorial staff by existing RLS.
grant update, delete on table public.newsletter_subscribers to authenticated;

-- Activity log creation only; reads remain limited by the existing SELECT policy.
grant insert on table public.activity_logs to authenticated;

-- Users can only mark their own notifications as read. Avoid granting
-- INSERT/DELETE or UPDATE on notification content/recipient fields.
grant update (is_read) on table public.notifications to authenticated;

-- Profile role/status mutations are performed by validated server-side
-- Edge Functions using service_role. The browser receives read-only access.
-- No direct authenticated UPDATE privilege is granted on profiles.

-- Preserve the narrowly scoped private helper access required by RLS policies.
grant usage on schema private to authenticated;

-- Future objects created by postgres must not regain broad default access.
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

commit;
