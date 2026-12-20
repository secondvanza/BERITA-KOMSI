-- Serialize sensitive super-admin changes and enforce the final-active-account
-- invariant at the database layer, including Auth-user cascade deletion.
create or replace function private.guard_last_active_super_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_super_admins bigint;
  removes_super_admin boolean := false;
begin
  if old.role <> 'super_admin' or old.is_active is not true then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    removes_super_admin := true;
  elsif new.role is distinct from 'super_admin' or new.is_active is distinct from true then
    removes_super_admin := true;
  end if;

  if not removes_super_admin then
    return new;
  end if;

  -- A transaction-scoped advisory lock serializes concurrent attempts to
  -- demote, deactivate, or delete active super-admin accounts.
  perform pg_catalog.pg_advisory_xact_lock(812734901::bigint);

  select count(*) into active_super_admins
  from public.profiles
  where role = 'super_admin' and is_active is true;

  if active_super_admins <= 1 then
    raise exception 'Super admin aktif terakhir tidak boleh dinonaktifkan, diturunkan perannya, atau dihapus.'
      using errcode = '23514';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function private.guard_last_active_super_admin() from public, anon, authenticated;

drop trigger if exists guard_last_active_super_admin on public.profiles;
create trigger guard_last_active_super_admin
before update of role, is_active or delete on public.profiles
for each row execute function private.guard_last_active_super_admin();
