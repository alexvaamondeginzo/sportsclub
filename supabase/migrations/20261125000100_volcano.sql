-- =====================================================================
-- Volcano · el asistente de MAGMA (módulo "volcano")
--
--   Un chat en la cabecera de cada club (y en la consola de la
--   plataforma) que responde dudas sobre el club con los datos que la
--   persona ya puede ver en la app. Volcano lee SIEMPRE con la sesión de
--   quien pregunta: las mismas reglas de fila (RLS) que protegen la app
--   protegen sus respuestas. No guarda nada en ninguna otra tabla.
--
--   * Módulo incluido en el plan, activo en todos los clubes; la
--     plataforma lo apaga por club desde su consola (set_club_module).
--   * volcano_chats: las conversaciones de cada persona. Solo las ve,
--     cambia y borra su dueño (ni la dirección del club ni la
--     plataforma). Se borran solas a los 30 días sin uso.
--   * Límite de uso: 50 mensajes al día por persona y ráfagas cortas
--     (rate_limit con las acciones 'volcano' y 'volcano_burst').
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Módulo
-- ---------------------------------------------------------------------
insert into public.modules (key, name, description, is_available, sort) values
  ('volcano', 'Volcano', 'Asistente que responde dudas del club con los datos que cada persona ya puede ver', true, 95)
on conflict (key) do update set name = excluded.name, description = excluded.description, is_available = true;

insert into public.plan_modules (plan_key, module_key) values ('base', 'volcano') on conflict do nothing;
insert into public.club_modules (club_id, module_key, enabled, source)
select s.club_id, 'volcano', true, 'plan'
  from public.club_subscriptions s
 where s.plan_key = 'base'
on conflict (club_id, module_key) do nothing;

-- ---------------------------------------------------------------------
-- 2. Conversaciones
-- ---------------------------------------------------------------------
create table public.volcano_chats (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Null: conversación en la consola de la plataforma.
  club_id    uuid references public.clubs (id) on delete cascade,
  title      text not null default 'Nueva conversación' check (char_length(btrim(title)) between 1 and 120),
  -- Mensajes en el formato de la interfaz (UIMessage[]). Tope de tamaño
  -- para que nadie use la tabla como almacén.
  messages   jsonb not null default '[]'::jsonb
             check (jsonb_typeof(messages) = 'array' and pg_column_size(messages) <= 524288),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index volcano_chats_owner_idx on public.volcano_chats (user_id, club_id, updated_at desc);
create index volcano_chats_updated_idx on public.volcano_chats (updated_at);

create trigger volcano_chats_set_updated_at before update on public.volcano_chats
  for each row execute function private.set_updated_at();

create trigger volcano_chats_prevent_club_change before update of club_id on public.volcano_chats
  for each row execute function private.prevent_club_change();

-- Ni de dueño.
create or replace function private.volcano_chats_freeze()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'a conversation cannot change owner' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger volcano_chats_freeze before update of user_id on public.volcano_chats
  for each row execute function private.volcano_chats_freeze();

-- ¿Puede esta persona usar Volcano aquí? Miembro activo de un club con
-- el módulo encendido, o administración de la plataforma (club nulo).
create or replace function private.can_use_volcano(p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_club is null then private.is_platform_admin()
    else private.is_member(p_club) and private.has_module(p_club, 'volcano')
  end;
$$;

alter table public.volcano_chats enable row level security;

create policy "volcano_chats: owner reads" on public.volcano_chats
  for select to authenticated using (user_id = (select auth.uid()));
create policy "volcano_chats: owner creates where allowed" on public.volcano_chats
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_use_volcano(club_id));
create policy "volcano_chats: owner writes where allowed" on public.volcano_chats
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.can_use_volcano(club_id));
create policy "volcano_chats: owner deletes" on public.volcano_chats
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.volcano_chats from anon, authenticated;
grant select, delete on public.volcano_chats to authenticated;
grant insert (id, club_id, title, messages) on public.volcano_chats to authenticated;
grant update (title, messages) on public.volcano_chats to authenticated;
grant all on public.volcano_chats to service_role;

-- ---------------------------------------------------------------------
-- 3. Límite de uso: dos acciones nuevas en rate_limit
-- ---------------------------------------------------------------------
create or replace function public.rate_limit(p_action text, p_max integer, p_window integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_start timestamptz;
  v_hits  integer;
begin
  if v_user is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  -- Known actions only: random names would let anyone fill the table.
  if p_action <> all (array['invite', 'announce', 'book', 'enter_tournament', 'import_players', 'export',
                            'export_my_data', 'delete_account', 'password_check', 'volcano', 'volcano_burst'])
     or p_max not between 1 and 10000 or p_window not between 10 and 86400 then
    raise exception 'invalid rate limit' using errcode = '22023';
  end if;
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window) * p_window);
  insert into private.rate_limit_hits as h (bucket, window_start, hits)
  values (p_action || ':' || v_user::text, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Limpieza diaria: conversaciones sin uso en 30 días
-- ---------------------------------------------------------------------
create or replace function public.cron_cleanup()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
  v_m integer;
  v_r integer;
  v_v integer;
begin
  delete from private.rate_limit_hits where window_start < now() - interval '2 days';
  get diagnostics v_n = row_count;
  delete from public.trial_requests
   where (status in ('joined', 'declined') and updated_at < now() - interval '1 year')
      or created_at < now() - interval '2 years';
  get diagnostics v_m = row_count;
  delete from private.charge_reminders where sent_at < now() - interval '400 days';
  get diagnostics v_r = row_count;
  delete from private.treasury_digests where sent_at < now() - interval '400 days';
  delete from public.volcano_chats where updated_at < now() - interval '30 days';
  get diagnostics v_v = row_count;
  return v_n + v_m + v_r + v_v;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. «Descargar mis datos» incluye las conversaciones con Volcano
-- ---------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_players uuid[];
begin
  if v_user is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_players from (
    select pg.player_id as x from public.player_guardians pg where pg.user_id = v_user
    union
    select p.id from public.players p where p.user_id = v_user
  ) s
  -- Only while the link still counts (active membership, open club):
  -- someone removed from a club no longer receives its records.
  where private.is_family_of(x);

  return jsonb_build_object(
    'generated_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                                          'full_name', pr.full_name)
                  from auth.users u left join public.profiles pr on pr.id = u.id where u.id = v_user),
    'memberships', coalesce((select jsonb_agg(jsonb_build_object('club', b.display_name, 'role', cm.role, 'status', cm.status, 'since', cm.created_at))
                               from public.club_members cm
                               join public.club_branding b on b.club_id = cm.club_id
                              where cm.user_id = v_user), '[]'),
    'players', coalesce((select jsonb_agg(jsonb_build_object(
                  'club', b.display_name,
                  'player', to_jsonb(p) - 'club_id' - 'user_id',
                  'relationship', (select pg.relationship from public.player_guardians pg where pg.player_id = p.id and pg.user_id = v_user),
                  'consents', coalesce((select jsonb_agg(to_jsonb(c) - 'club_id') from public.consents c where c.player_id = p.id), '[]'),
                  'attendance', coalesce((select jsonb_agg(jsonb_build_object('session_starts_at', s.starts_at, 'status', a.status))
                                            from public.attendance a join public.training_sessions s on s.id = a.session_id
                                           where a.player_id = p.id), '[]'),
                  'charges', coalesce((select jsonb_agg(jsonb_build_object(
                                 'description', ch.description, 'amount_cents', ch.amount_cents, 'due_on', ch.due_on, 'status', ch.status,
                                 'payments', coalesce((select jsonb_agg(jsonb_build_object('receipt_number', pa.receipt_number, 'paid_on', pa.paid_on,
                                                                                           'amount_cents', pa.amount_cents, 'method', pa.method))
                                                         from public.payments pa where pa.charge_id = ch.id), '[]')))
                                         from public.charges ch where ch.player_id = p.id), '[]'),
                  'tournaments', coalesce((select jsonb_agg(jsonb_build_object('tournament', t.name, 'entered_at', e.created_at))
                                             from public.tournament_entries e join public.tournaments t on t.id = e.tournament_id
                                            where p.id in (e.player_id, e.partner_id)), '[]')))
                from public.players p join public.club_branding b on b.club_id = p.club_id
               where p.id = any (v_players)), '[]'),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('starts_at', bk.starts_at, 'ends_at', bk.ends_at, 'status', bk.status, 'note', bk.note))
                            from public.court_bookings bk where bk.booked_by = v_user), '[]'),
    'announcements_read', coalesce((select jsonb_agg(jsonb_build_object('title', a.title, 'read_at', r.read_at))
                                      from public.announcement_reads r join public.announcements a on a.id = r.announcement_id
                                     where r.user_id = v_user), '[]'),
    'announcements_written', coalesce((select jsonb_agg(jsonb_build_object('title', a.title, 'published_at', a.published_at))
                                         from public.announcements a where a.author_id = v_user), '[]'),
    'volcano_chats', coalesce((select jsonb_agg(jsonb_build_object('club', b.display_name, 'title', vc.title, 'created_at', vc.created_at,
                                                                   'updated_at', vc.updated_at, 'messages', vc.messages) order by vc.updated_at desc)
                                 from public.volcano_chats vc left join public.club_branding b on b.club_id = vc.club_id
                                where vc.user_id = v_user), '[]')
  );
end;
$$;

revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated, service_role;
revoke execute on function public.rate_limit(text, integer, integer) from public, anon;
grant execute on function public.rate_limit(text, integer, integer) to authenticated, service_role;
revoke execute on function public.cron_cleanup() from public, anon, authenticated;
grant execute on function public.cron_cleanup() to service_role;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
