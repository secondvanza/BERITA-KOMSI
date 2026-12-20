-- Cover the article_id foreign key for article deletion/update checks
-- and notification lookups scoped to an article.
create index if not exists notifications_article_id_idx
  on public.notifications (article_id);
