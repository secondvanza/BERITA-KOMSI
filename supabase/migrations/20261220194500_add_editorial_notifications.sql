create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  article_id uuid references public.articles(id) on delete cascade,
  notification_type text not null check (notification_type in ('article_submitted','article_revision','article_approved','article_published')),
  title text not null,
  message text not null,
  href text not null default '/admin/notifikasi',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (recipient_id, is_read)
  where is_read = false;

alter table public.notifications enable row level security;
revoke all on table public.notifications from anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (is_read) on table public.notifications to authenticated;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications"
  on public.notifications for select to authenticated
  using ((select auth.uid()) = recipient_id);

drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read"
  on public.notifications for update to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

create or replace function private.notify_article_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient record;
  notification_type_value text;
  notification_title text;
  notification_message text;
begin
  if old.status is not distinct from new.status then
    return new;
  end if;

  if new.status = 'in_review' then
    notification_type_value := 'article_submitted';
    notification_title := 'Naskah baru menunggu review';
    notification_message := 'Naskah "' || coalesce(new.title, 'Tanpa judul') || '" telah dikirim untuk ditinjau.';
    for recipient in
      select p.id
      from public.profiles p
      where p.is_active is true
        and p.role in ('super_admin','admin','editor','editor_in_chief')
    loop
      insert into public.notifications (recipient_id, article_id, notification_type, title, message, href)
      values (recipient.id, new.id, notification_type_value, notification_title, notification_message,
        '/admin/berita/' || new.id::text || '/edit');
    end loop;
  elsif new.status in ('revision','ready_to_publish','published') and new.author_id is not null then
    if new.status = 'revision' then
      notification_type_value := 'article_revision';
      notification_title := 'Naskah perlu direvisi';
      notification_message := 'Naskah "' || coalesce(new.title, 'Tanpa judul') || '" dikembalikan oleh editor untuk diperbaiki.';
    elsif new.status = 'ready_to_publish' then
      notification_type_value := 'article_approved';
      notification_title := 'Naskah disetujui editor';
      notification_message := 'Naskah "' || coalesce(new.title, 'Tanpa judul') || '" telah disetujui dan siap diterbitkan.';
    else
      notification_type_value := 'article_published';
      notification_title := 'Berita telah diterbitkan';
      notification_message := 'Naskah "' || coalesce(new.title, 'Tanpa judul') || '" sudah dipublikasikan.';
    end if;

    insert into public.notifications (recipient_id, article_id, notification_type, title, message, href)
    values (new.author_id, new.id, notification_type_value, notification_title, notification_message,
      '/admin/berita/' || new.id::text || '/edit');
  end if;

  return new;
end;
$$;

revoke all on function private.notify_article_status_change() from public, anon, authenticated;
drop trigger if exists articles_notify_status_change on public.articles;
create trigger articles_notify_status_change
  after update of status on public.articles
  for each row
  when (old.status is distinct from new.status)
  execute function private.notify_article_status_change();
