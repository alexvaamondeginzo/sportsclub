-- =====================================================================
-- Test helpers and fixtures. Loaded after the migrations, only into
-- the throwaway test database. Two fictitious clubs with every role.
-- =====================================================================

create schema if not exists tap;
create extension if not exists pgtap with schema tap;
grant usage on schema tap to authenticated, anon;
grant execute on all functions in schema tap to authenticated, anon;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

create table tests.ids (key text primary key, id uuid not null);
grant select on tests.ids to authenticated, anon;

create or replace function tests.id(p_key text) returns uuid
language sql stable as $$
  select id from tests.ids where key = p_key;
$$;

create or replace function tests.put(p_key text, p_id uuid) returns uuid
language sql as $$
  insert into tests.ids (key, id) values (p_key, p_id)
  on conflict (key) do update set id = excluded.id
  returning id;
$$;

create or replace function tests.create_user(p_key text) returns uuid
language plpgsql as $$
declare v uuid;
begin
  insert into auth.users (email, raw_user_meta_data)
  values (p_key || '@test.local', jsonb_build_object('full_name', initcap(replace(p_key, '_', ' '))))
  returning id into v;
  return tests.put(p_key, v);
end;
$$;

create or replace function tests.member(p_key text, p_club_key text, p_user_key text, p_role text) returns uuid
language plpgsql as $$
declare v uuid;
begin
  insert into public.club_members (club_id, user_id, role)
  values (tests.id(p_club_key), tests.id(p_user_key), p_role)
  returning id into v;
  return tests.put(p_key, v);
end;
$$;

-- Act as a signed-in user, exactly as a request through the Supabase API.
create or replace function tests.login_as(p_key text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
                     json_build_object('sub', tests.id(p_key), 'role', 'authenticated', 'aal', 'aal2', 'session_id', md5(p_key)::uuid)::text, true);
  execute 'set local role authenticated';
end;
$$;

create or replace function tests.login_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end;
$$;

create or replace function tests.logout() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Every table or view in `public` with a club_id, and how many of its
-- rows for p_club the CURRENT role can see. Used to prove isolation
-- generically: a new table is covered without writing a new test.
create or replace function tests.visible_rows_of_club(p_club uuid) returns setof text
language plpgsql as $$
declare
  r record;
  n bigint;
begin
  for r in
    select c.table_name
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'public'
       and c.column_name = 'club_id'
       and t.table_type in ('BASE TABLE', 'VIEW')
     order by 1
  loop
    execute format('select count(*) from public.%I where club_id = $1', r.table_name) into n using p_club;
    if n > 0 then
      return next r.table_name || ' (' || n || ')';
    end if;
  end loop;
  if exists (select 1 from public.clubs where id = p_club) then
    return next 'clubs (1)';
  end if;
end;
$$;

grant execute on all functions in schema tests to authenticated, anon;

-- ---------------------------------------------------------------------
-- Fixtures (run as the table owner, so RLS does not apply here)
--
--   Club A "tenis-norte"                 Club B "padel-sur"
--   admin_a, coach_a, coach_a2,          admin_b, guardian_b
--   assistant_a, guardian_a, player_a
--
--   group_a1: kid_a1 (guardian_a), adult_a (player_a)
--             coaches: coach_a (lead), assistant_a (a second coach)
--   group_a2: kid_a2 · coach: coach_a2
--   group_b1: kid_b1 (guardian_b)
-- ---------------------------------------------------------------------
create or replace function tests.seed() returns void
language plpgsql as $$
declare
  ca uuid;
  cb uuid;
  v  uuid;
begin
  perform tests.create_user('platform');
  perform tests.create_user('admin_a');
  perform tests.create_user('coach_a');
  perform tests.create_user('coach_a2');
  perform tests.create_user('assistant_a');
  perform tests.create_user('guardian_a');
  perform tests.create_user('player_a');
  perform tests.create_user('admin_b');
  perform tests.create_user('guardian_b');
  perform tests.create_user('outsider');
  insert into public.platform_admins (user_id) values (tests.id('platform'));

  insert into public.clubs (slug, name, status) values ('tenis-norte', 'Club Tenis Norte', 'active') returning id into ca;
  insert into public.clubs (slug, name, status) values ('padel-sur', 'Pádel Sur', 'active') returning id into cb;
  perform tests.put('club_a', ca);
  perform tests.put('club_b', cb);
  insert into public.club_branding (club_id, display_name) values (ca, 'Club Tenis Norte'), (cb, 'Pádel Sur');
  insert into public.club_subscriptions (club_id, plan_key, status) values (ca, 'base', 'active'), (cb, 'base', 'active');

  perform tests.member('m_admin_a',     'club_a', 'admin_a',     'admin');
  perform tests.member('m_coach_a',     'club_a', 'coach_a',     'coach');
  perform tests.member('m_coach_a2',    'club_a', 'coach_a2',    'coach');
  perform tests.member('m_assistant_a', 'club_a', 'assistant_a', 'coach');  -- a second coach of group_a1 (was «assistant» before R2)
  perform tests.member('m_guardian_a',  'club_a', 'guardian_a',  'guardian');
  perform tests.member('m_player_a',    'club_a', 'player_a',    'player');
  perform tests.member('m_admin_b',     'club_b', 'admin_b',     'admin');
  perform tests.member('m_guardian_b',  'club_b', 'guardian_b',  'guardian');

  insert into public.categories (club_id, name, min_age, max_age) values (ca, 'Sub-13', 11, 12) returning id into v;
  perform tests.put('cat_a', v);
  insert into public.categories (club_id, name) values (cb, 'Adultos') returning id into v;
  perform tests.put('cat_b', v);

  -- players
  insert into public.players (club_id, first_name, last_name, birth_date, category_id)
  values (ca, 'Lucía', 'Pérez', date '2014-03-02', tests.id('cat_a')) returning id into v;
  perform tests.put('kid_a1', v);
  insert into public.players (club_id, first_name, last_name, birth_date)
  values (ca, 'Mateo', 'Rey', date '2013-07-20') returning id into v;
  perform tests.put('kid_a2', v);
  insert into public.players (club_id, first_name, last_name, user_id)
  values (ca, 'Ana', 'Adulta', tests.id('player_a')) returning id into v;
  perform tests.put('adult_a', v);
  insert into public.players (club_id, first_name, last_name, category_id)
  values (cb, 'Bruno', 'Sur', tests.id('cat_b')) returning id into v;
  perform tests.put('kid_b1', v);

  insert into public.player_guardians (club_id, player_id, user_id, relationship)
  values (ca, tests.id('kid_a1'), tests.id('guardian_a'), 'mother'),
         (cb, tests.id('kid_b1'), tests.id('guardian_b'), 'father');

  -- groups
  insert into public.groups (club_id, name) values (ca, 'Iniciación martes') returning id into v;
  perform tests.put('group_a1', v);
  insert into public.groups (club_id, name) values (ca, 'Competición') returning id into v;
  perform tests.put('group_a2', v);
  insert into public.groups (club_id, name) values (cb, 'Adultos noche') returning id into v;
  perform tests.put('group_b1', v);

  insert into public.group_players (club_id, group_id, player_id) values
    (ca, tests.id('group_a1'), tests.id('kid_a1')),
    (ca, tests.id('group_a1'), tests.id('adult_a')),
    (ca, tests.id('group_a2'), tests.id('kid_a2')),
    (cb, tests.id('group_b1'), tests.id('kid_b1'));

  insert into public.group_coaches (club_id, group_id, member_id, is_lead) values
    (ca, tests.id('group_a1'), tests.id('m_coach_a'), true),
    (ca, tests.id('group_a1'), tests.id('m_assistant_a'), false),
    (ca, tests.id('group_a2'), tests.id('m_coach_a2'), true);

  -- training
  insert into public.training_schedules (club_id, group_id, weekday, start_time, end_time, valid_from)
  values (ca, tests.id('group_a1'), 2, time '18:00', time '19:30', date '2026-09-01') returning id into v;
  perform tests.put('sched_a1', v);

  insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
  values (ca, tests.id('group_a1'), now() + interval '2 days', now() + interval '2 days 90 minutes') returning id into v;
  perform tests.put('session_a1', v);
  insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
  values (ca, tests.id('group_a1'), now() - interval '2 days', now() - interval '2 days' + interval '90 minutes') returning id into v;
  perform tests.put('session_a1_past', v);
  insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
  values (ca, tests.id('group_a2'), now() + interval '2 days', now() + interval '2 days 90 minutes') returning id into v;
  perform tests.put('session_a2', v);
  insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
  values (cb, tests.id('group_b1'), now() + interval '2 days', now() + interval '2 days 90 minutes') returning id into v;
  perform tests.put('session_b1', v);

  -- treasury
  insert into public.fee_plans (club_id, name, amount_cents) values (ca, 'Cuota mensual', 3000) returning id into v;
  perform tests.put('fee_a', v);
  insert into public.fee_plans (club_id, name, amount_cents) values (cb, 'Cuota pádel', 2500) returning id into v;
  perform tests.put('fee_b', v);

  insert into public.player_fee_plans (club_id, player_id, fee_plan_id, starts_on) values
    (ca, tests.id('kid_a1'),  tests.id('fee_a'), date '2026-09-01'),
    (ca, tests.id('adult_a'), tests.id('fee_a'), date '2026-09-01'),
    (cb, tests.id('kid_b1'),  tests.id('fee_b'), date '2026-09-01');
  insert into public.player_fee_plans (club_id, player_id, fee_plan_id, custom_amount_cents, starts_on)
  values (ca, tests.id('kid_a2'), tests.id('fee_a'), 1500, date '2026-09-01');

  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on)
  values (ca, tests.id('kid_a1'), tests.id('fee_a'), date '2026-10-01', 'membership_fee', 'Cuota 10/2026', 3000, date '2026-10-05')
  returning id into v;
  perform tests.put('charge_a1', v);
  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on)
  values (ca, tests.id('kid_a2'), tests.id('fee_a'), date '2026-10-01', 'membership_fee', 'Cuota 10/2026', 1500, date '2026-10-05')
  returning id into v;
  perform tests.put('charge_a2', v);
  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on)
  values (cb, tests.id('kid_b1'), tests.id('fee_b'), date '2026-10-01', 'membership_fee', 'Cuota 10/2026', 2500, date '2026-10-05')
  returning id into v;
  perform tests.put('charge_b1', v);

  -- comms
  insert into public.announcements (club_id, author_id, title, body)
  values (ca, tests.id('admin_a'), 'Bienvenida', 'Empieza la temporada') returning id into v;
  perform tests.put('ann_a_club', v);
  insert into public.announcement_targets (club_id, announcement_id, kind) values (ca, v, 'club');

  insert into public.announcements (club_id, author_id, title, body)
  values (ca, tests.id('coach_a2'), 'Competición', 'Sábado torneo') returning id into v;
  perform tests.put('ann_a_g2', v);
  insert into public.announcement_targets (club_id, announcement_id, kind, group_id) values (ca, v, 'group', tests.id('group_a2'));

  insert into public.announcements (club_id, author_id, title, body)
  values (cb, tests.id('admin_b'), 'Hola', 'Club B') returning id into v;
  perform tests.put('ann_b', v);
  insert into public.announcement_targets (club_id, announcement_id, kind) values (cb, v, 'club');
end;
$$;
