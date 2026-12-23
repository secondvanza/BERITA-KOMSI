-- Allow public comment submissions through narrowly-scoped SECURITY DEFINER RPCs.
-- This avoids requiring a service-role secret for the public comment form.
create or replace function public.submit_public_article_comment(
  p_article_id uuid,
  p_name text,
  p_email text,
  p_body text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_name is null or pg_catalog.length(pg_catalog.btrim(p_name)) < 1
     or pg_catalog.length(pg_catalog.btrim(p_name)) > 100
     or p_body is null or pg_catalog.length(pg_catalog.btrim(p_body)) < 3
     or pg_catalog.length(pg_catalog.btrim(p_body)) > 1500
     or (p_email is not null and pg_catalog.length(p_email) > 254) then
    raise exception 'Invalid comment data.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.articles a
    where a.id = p_article_id
      and a.status = 'published'
      and a.published_at is not null
      and a.published_at <= pg_catalog.now()
  ) then
    raise exception 'Published article not found.' using errcode = 'P0002';
  end if;

  insert into public.comments (article_id, name, email, body, status)
  values (p_article_id, pg_catalog.btrim(p_name), nullif(pg_catalog.lower(pg_catalog.btrim(p_email)), ''),
          pg_catalog.btrim(p_body), 'pending');
end;
$$;

revoke all on function public.submit_public_article_comment(uuid,text,text,text) from public;
revoke all on function public.submit_public_article_comment(uuid,text,text,text) from anon, authenticated;
grant execute on function public.submit_public_article_comment(uuid,text,text,text) to anon, authenticated;
grant execute on function public.consume_public_submission_limit(text,text,integer,integer) to anon, authenticated;
