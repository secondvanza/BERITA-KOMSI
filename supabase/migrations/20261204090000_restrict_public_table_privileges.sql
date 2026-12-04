-- Restrict table privileges independently from RLS.
-- RLS controls rows; SQL grants control which operations a role can attempt.
-- Keep service_role privileges untouched for trusted server-side operations.

begin;

revoke all privileges on all tables in schema public from public, anon, authenticated;
revoke all privileges on all sequences in schema public from public, anon, authenticated;

-- Authenticated users may read application data; RLS determines which rows
-- are visible (including draft/editorial rows for authorized staff).
grant select on all tables in schema public to authenticated;

-- Public read surfaces. Existing RLS policies continue to filter rows.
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

-- Public article-tag links are visible only when their parent article is published.
drop policy if exists "Published article tags are public" on public.article_tags;
create policy "Published article tags are public"
  on public.article_tags for select to anon, authenticated
  using (exists (
    select 1 from public.articles a
    where a.id = article_id
      and a.status = 'published'
      and a.published_at is not null
      and a.published_at <= now()
  ));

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

-- Profiles are intentionally narrower: role changes go through the
-- SECURITY DEFINER admin_set_profile_role() function.
grant select on table public.profiles to authenticated;
grant update (is_active) on table public.profiles to authenticated;

-- Prevent future tables/sequences created by the migration owners from
-- silently restoring broad anon/authenticated privileges.
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role supabase_admin in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role supabase_admin in schema public
  revoke all on sequences from public, anon, authenticated;

-- Future functions should not become callable by every API role by default.
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
alter default privileges for role supabase_admin in schema public
  revoke execute on functions from public, anon, authenticated;

commit;
