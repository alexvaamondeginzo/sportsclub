-- Profiles of people who sign in with Google (migration 20261123000700).
begin;
set search_path = public, tap;
select plan(2);
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'g1@example.com', '{"name": "Marta Gil"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'g2@example.com', '{"full_name": " Pablo Ruiz ", "name": "Pablo"}');
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'Marta Gil', 'takes «name» when there is no «full_name»');
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000002'), 'Pablo Ruiz', 'prefers «full_name», trimmed');
select * from finish();
rollback;
