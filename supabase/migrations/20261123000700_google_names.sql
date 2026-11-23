-- Sign in with Google: Google sends the person's name as `full_name` and
-- also as `name`; take whichever comes, so the profile is never blank.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), 120), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
