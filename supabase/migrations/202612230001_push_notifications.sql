-- Push notification subscriptions for public readers.
create table if not exists public.push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 endpoint text not null unique,
 subscription jsonb not null,
 user_agent text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
grant insert, update, delete on public.push_subscriptions to anon, authenticated;
drop policy if exists "Public can register push subscription" on public.push_subscriptions;
create policy "Public can register push subscription" on public.push_subscriptions
 for insert to anon, authenticated with check (length(endpoint)>20 and jsonb_typeof(subscription)='object');
drop policy if exists "Public can refresh push subscription" on public.push_subscriptions;
create policy "Public can refresh push subscription" on public.push_subscriptions
 for update to anon, authenticated using (true)
 with check (length(endpoint)>20 and jsonb_typeof(subscription)='object');
drop policy if exists "Public can remove push subscription" on public.push_subscriptions;
create policy "Public can remove push subscription" on public.push_subscriptions
 for delete to anon, authenticated using (true);
