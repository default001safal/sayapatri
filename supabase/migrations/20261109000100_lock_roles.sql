-- Roles are not self-service. Sign-up metadata comes from the client, so it may only choose between
-- 'couple' and 'vendor'; 'admin' (which reviews verifications and reads private documents) is granted
-- by Sayapatri alone, from the dashboard or with the service role.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, role)
  values (
    new.id,
    new.phone,
    case when new.raw_user_meta_data ->> 'role' = 'vendor' then 'vendor'::public.app_role else 'couple'::public.app_role end
  );
  return new;
end $$;

-- Signed-in users can edit their own profile, but not their role.
create function public.lock_profile_role() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and new.role = 'admin' then
      raise exception 'Only Sayapatri can make an admin';
    elsif tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Your role can only be changed by Sayapatri';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_lock_role before insert or update on public.profiles
  for each row execute function public.lock_profile_role();
