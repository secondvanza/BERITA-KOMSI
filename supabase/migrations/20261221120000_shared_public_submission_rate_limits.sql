-- Shared, atomic rate limiting for public comments and newsletter submissions.
create table if not exists private.public_submission_rate_limits (
  scope text not null check (scope in ('comments', 'newsletter')),
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  request_count integer not null check (request_count > 0),
  window_started_at timestamptz not null,
  primary key (scope, ip_hash)
);

create index if not exists public_submission_rate_limits_window_idx
  on private.public_submission_rate_limits (window_started_at);

revoke all on table private.public_submission_rate_limits from public, anon, authenticated;

create or replace function public.consume_public_submission_limit(
  p_scope text,
  p_ip_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_count integer;
  current_time timestamptz := pg_catalog.clock_timestamp();
begin
  if p_scope is null or p_scope not in ('comments', 'newsletter')
    or p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}
    raise exception 'Invalid public submission rate-limit arguments.'
      using errcode = '22023';
  end if;

  insert into private.public_submission_rate_limits as limits
    (scope, ip_hash, request_count, window_started_at)
  values (p_scope, p_ip_hash, 1, current_time)
  on conflict (scope, ip_hash) do update
    set request_count = case
      when limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= current_time
        then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= current_time
        then current_time
      else limits.window_started_at
    end
  returning request_count into current_count;

  -- Opportunistic cleanup bounds storage without requiring a paid scheduler.
  delete from private.public_submission_rate_limits
  where window_started_at < current_time - interval '1 day';

  return current_count <= p_limit;
end;
$$;

revoke all on function public.consume_public_submission_limit(text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_public_submission_limit(text, text, integer, integer)
  to service_role;

    or p_limit is null or p_limit < 1 or p_limit > 100
    or p_window_seconds is null or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'Invalid public submission rate-limit arguments.'
      using errcode = '22023';
  end if;

  insert into private.public_submission_rate_limits as limits
    (scope, ip_hash, request_count, window_started_at)
  values (p_scope, p_ip_hash, 1, current_time)
  on conflict (scope, ip_hash) do update
    set request_count = case
      when limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= current_time
        then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= current_time
        then current_time
      else limits.window_started_at
    end
  returning request_count into current_count;

  -- Opportunistic cleanup bounds storage without requiring a paid scheduler.
  delete from private.public_submission_rate_limits
  where window_started_at < current_time - interval '1 day';

  return current_count <= p_limit;
end;
$$;

revoke all on function public.consume_public_submission_limit(text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_public_submission_limit(text, text, integer, integer)
  to service_role;
