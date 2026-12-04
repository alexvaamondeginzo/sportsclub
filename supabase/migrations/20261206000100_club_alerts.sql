-- =====================================================================
-- Panel de la directiva: alertas y crecimiento.
--   club_alerts(club) — lo que conviene mirar hoy (solo club.manage):
--     * absence: jugadores en activo que han dejado de venir. Cuentan los
--       entrenamientos de sus grupos de los últimos 28 días en los que se
--       pasó lista; alerta con 3 o más y una asistencia por debajo de 1/3.
--     * debt: recibos vencidos hace más de 30 días, por jugador.
--     * document: documentos de jugadores y del equipo técnico que caducan
--       en los próximos 30 días o ya han caducado (el último de cada tipo).
--     * registration: inscripciones online pendientes de revisar.
--   club_growth(club) — jugadores en activo, altas y bajas de la temporada
--     (según el mes de inicio de Pagos → Ajustes) y del mes.
-- Solo se leen datos que la directiva ya ve en otras pantallas.
-- =====================================================================

create or replace function public.club_alerts(p_club uuid)
returns table (
  kind        text,
  player_id   uuid,
  member_id   uuid,
  name        text,
  detail      text,
  amount      integer,
  happened_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz    text;
  v_today date;
begin
  if not private.has_permission(p_club, 'club.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(c.timezone, 'Atlantic/Canary') into v_tz from public.clubs c where c.id = p_club;
  v_today := (now() at time zone v_tz)::date;

  -- Players who stopped coming.
  return query
    with recent as (
      select s.id, s.group_id, s.starts_at
        from public.training_sessions s
       where s.club_id = p_club
         and s.status <> 'cancelled'
         and s.starts_at < now()
         and s.starts_at >= now() - interval '28 days'
         and exists (select 1 from public.attendance a where a.session_id = s.id)
    ),
    per_player as (
      select gp.player_id,
             count(*)::integer as sessions,
             count(*) filter (where a.status in ('present', 'late'))::integer as attended
        from recent r
        join public.group_players gp on gp.group_id = r.group_id and gp.club_id = p_club
        left join public.attendance a on a.session_id = r.id and a.player_id = gp.player_id
       group by gp.player_id
    ),
    last_seen as (
      select a.player_id, max((s.starts_at at time zone v_tz)::date) as day
        from public.attendance a
        join public.training_sessions s on s.id = a.session_id
       where a.club_id = p_club and a.status in ('present', 'late')
       group by a.player_id
    )
    select 'absence'::text, p.id, null::uuid, p.first_name || ' ' || p.last_name,
           pp.attended || ' de ' || pp.sessions || ' entrenamientos en las últimas 4 semanas',
           pp.sessions - pp.attended, ls.day
      from per_player pp
      join public.players p on p.id = pp.player_id and p.club_id = p_club and p.status = 'active'
      left join last_seen ls on ls.player_id = p.id
     where pp.sessions >= 3 and pp.attended * 3 < pp.sessions
     order by pp.attended, ls.day nulls first;

  -- Old debts.
  return query
    select 'debt'::text, p.id, null::uuid, p.first_name || ' ' || p.last_name,
           count(*)::integer || case when count(*) = 1 then ' recibo vencido' else ' recibos vencidos' end,
           sum(c.amount_cents - coalesce((select sum(pa.amount_cents) from public.payments pa where pa.charge_id = c.id), 0))::integer,
           min(c.due_on)
      from public.charges c
      join public.players p on p.id = c.player_id and p.club_id = c.club_id
     where c.club_id = p_club
       and private.has_module(p_club, 'treasury')
       and c.status in ('pending', 'partially_paid')
       and c.due_on < v_today - 30
     group by p.id, p.first_name, p.last_name
     order by 6 desc;

  -- Documents about to expire (the latest of each kind per person).
  return query
    with latest as (
      select distinct on (d.player_id, d.member_id, d.kind) d.*
        from public.club_documents d
       where d.club_id = p_club
         and d.kind in ('license', 'medical', 'insurance', 'background_check', 'id_card')
         and d.expires_on is not null
       order by d.player_id, d.member_id, d.kind, d.expires_on desc
    )
    select 'document'::text, l.player_id, l.member_id,
           coalesce(p.first_name || ' ' || p.last_name, nullif(pr.full_name, ''), 'Miembro del equipo'),
           case l.kind
             when 'license' then 'Licencia federativa'
             when 'medical' then 'Reconocimiento médico'
             when 'insurance' then 'Seguro deportivo'
             when 'background_check' then 'Certificado negativo de delitos sexuales'
             else 'DNI o NIE'
           end || case when l.expires_on < v_today then ' caducado' else ' caduca pronto' end,
           null::integer,
           l.expires_on
      from latest l
      left join public.players p on p.id = l.player_id
      left join public.club_members cm on cm.id = l.member_id
      left join public.profiles pr on pr.id = cm.user_id
     where l.expires_on <= v_today + 30
       and (l.player_id is null or p.status = 'active')
       and (l.member_id is null or cm.status = 'active')
     order by l.expires_on;

  -- Online registrations waiting for an answer.
  return query
    select 'registration'::text, null::uuid, null::uuid, null::text,
           count(*)::integer || case when count(*) = 1 then ' inscripción por revisar' else ' inscripciones por revisar' end,
           count(*)::integer, min((r.created_at at time zone v_tz)::date)
      from public.registration_requests r
     where r.club_id = p_club and r.status = 'new'
    having count(*) > 0;
end;
$$;

create or replace function public.club_growth(p_club uuid)
returns table (
  season_start         date,
  active_now           integer,
  active_season_start  integer,
  joined_season        integer,
  left_season          integer,
  joined_month         integer,
  left_month           integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz     text;
  v_today  date;
  v_month  integer;
  v_season date;
  v_first  date;
begin
  if not private.has_permission(p_club, 'club.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(c.timezone, 'Atlantic/Canary') into v_tz from public.clubs c where c.id = p_club;
  v_today := (now() at time zone v_tz)::date;
  select coalesce(t.season_start_month, 9) into v_month from public.treasury_settings t where t.club_id = p_club;
  v_month := coalesce(v_month, 9);
  v_season := make_date(extract(year from v_today)::integer - case when extract(month from v_today) < v_month then 1 else 0 end, v_month, 1);
  v_first := date_trunc('month', v_today)::date;
  return query
    select v_season,
           count(*) filter (where p.status = 'active')::integer,
           count(*) filter (where p.joined_on < v_season and (p.left_on is null or p.left_on >= v_season))::integer,
           count(*) filter (where p.joined_on >= v_season)::integer,
           count(*) filter (where p.status = 'left' and p.left_on >= v_season)::integer,
           count(*) filter (where p.joined_on >= v_first)::integer,
           count(*) filter (where p.status = 'left' and p.left_on >= v_first)::integer
      from public.players p
     where p.club_id = p_club;
end;
$$;

revoke execute on function public.club_alerts(uuid) from public, anon;
revoke execute on function public.club_growth(uuid) from public, anon;
grant execute on function public.club_alerts(uuid) to authenticated, service_role;
grant execute on function public.club_growth(uuid) to authenticated, service_role;
