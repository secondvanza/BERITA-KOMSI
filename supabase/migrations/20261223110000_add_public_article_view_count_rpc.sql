create or replace function public.get_public_article_view_count(p_article_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint
  from public.article_views av
  join public.articles a on a.id = av.article_id
  where av.article_id = p_article_id
    and a.status = 'published'
    and a.published_at is not null
    and a.published_at <= now();
$$;

-- This public RPC returns only an aggregate for an already-published article.
revoke all on function public.get_public_article_view_count(uuid) from public;
revoke all on function public.get_public_article_view_count(uuid) from anon, authenticated;
grant execute on function public.get_public_article_view_count(uuid) to anon, authenticated;
