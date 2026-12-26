-- =====================================================================
-- Panel de la directiva: evolución mes a mes (los últimos 12 meses,
-- el actual incluido).
--   club_evolution(club) — por mes:
--     * players: jugadores en activo el último día del mes (hoy, en el
--       mes en curso).
--     * attended / expected: asistencias (presente o tarde) y plazas de
--       los entrenamientos del mes en los que se pasó lista.
--     * billed_cents: lo cargado con vencimiento en el mes (sin los
--       recibos anulados ni condonados); collected_cents: lo cobrado en
--       el mes. Nulos si el club no usa Pagos.
-- Solo club.manage, como el resto del panel.
-- =====================================================================

create or replace function public.club_evolution(p_club uuid)
returns table (
  month            date,
  players          integer,
  attended         integer,
  expected         integer,
  billed_cents     bigint,
  collected_cents  bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz       text;
  v_today    date;
  v_first    date;
  v_treasury boolean;
begin
  if not private.has_permission(p_club, 'club.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(c.timezone, 'Atlantic/Canary') into v_tz from public.clubs c where c.id = p_club;
  v_today := (now() at time zone v_tz)::date;
  v_first := (date_trunc('month', v_today) - interval '11 months')::date;
  v_treasury := private.has_module(p_club, 'treasury');

  return query
    with months as (
      select m::date as month, least((m + interval '1 month - 1 day')::date, v_today) as last_day
        from generate_series(v_first, date_trunc('month', v_today)::date, interval '1 month') m
    ),
    roster as (
      select mo.month,
             count(p.id)::integer as players
        from months mo
        left join public.players p
          on p.club_id = p_club
         and p.joined_on <= mo.last_day
         and (p.left_on is null or p.left_on > mo.last_day)
         and (p.status <> 'left' or p.left_on is not null)
       group by mo.month
    ),
    registers as (
      select date_trunc('month', s.starts_at at time zone v_tz)::date as month,
             count(*) filter (where a.status in ('present', 'late'))::integer as attended,
             count(*)::integer as expected
        from public.training_sessions s
        join public.attendance a on a.session_id = s.id
       where s.club_id = p_club
         and s.status <> 'cancelled'
         and s.starts_at >= (v_first::timestamp at time zone v_tz)
         and s.starts_at < now()
       group by 1
    ),
    billed as (
      select date_trunc('month', c.due_on)::date as month, sum(c.amount_cents)::bigint as cents
        from public.charges c
       where c.club_id = p_club
         and c.status not in ('waived', 'cancelled')
         and c.due_on >= v_first and c.due_on <= v_today
       group by 1
    ),
    collected as (
      select date_trunc('month', pa.paid_on)::date as month, sum(pa.amount_cents)::bigint as cents
        from public.payments pa
       where pa.club_id = p_club
         and pa.paid_on >= v_first and pa.paid_on <= v_today
       group by 1
    )
    select mo.month,
           r.players,
           coalesce(g.attended, 0),
           coalesce(g.expected, 0),
           case when v_treasury then coalesce(b.cents, 0) end,
           case when v_treasury then coalesce(co.cents, 0) end
      from months mo
      join roster r on r.month = mo.month
      left join registers g on g.month = mo.month
      left join billed b on b.month = mo.month
      left join collected co on co.month = mo.month
     order by mo.month;
end;
$$;

revoke execute on function public.club_evolution(uuid) from public, anon;
grant execute on function public.club_evolution(uuid) to authenticated, service_role;
