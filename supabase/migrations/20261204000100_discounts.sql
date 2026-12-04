-- =====================================================================
-- Descuentos automáticos y pago a plazos.
--   1. Reglas del club (treasury_settings): % para el 2.º hermano, para
--      el 3.º y siguientes, y para familia numerosa. No se suman: se
--      aplica el mayor.
--   2. Hermanos: jugadores activos del club que comparten tutor en la app
--      o el mismo correo de contacto (componentes conexas). Paga entero
--      el mayor; después, por fecha de nacimiento.
--   3. Familia numerosa: casilla en la ficha, con caducidad opcional.
--   4. Cada cuota dice si admite descuentos (la licencia, por ejemplo,
--      no) y en cuántos plazos se cobra (matrícula y cuota anual); la
--      asignación de un jugador puede cambiar los plazos.
--   5. Los recibos guardan el descuento aplicado y el plazo, para que la
--      familia vea por qué paga lo que paga. Un importe puesto a mano en
--      la ficha manda: no se le aplican reglas.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Columnas nuevas
-- ---------------------------------------------------------------------
alter table public.treasury_settings
  add column sibling_second_pct integer not null default 0 check (sibling_second_pct between 0 and 100),
  add column sibling_third_pct  integer not null default 0 check (sibling_third_pct between 0 and 100),
  add column large_family_pct   integer not null default 0 check (large_family_pct between 0 and 100);

grant update (sibling_second_pct, sibling_third_pct, large_family_pct) on public.treasury_settings to authenticated;

alter table public.fee_plans
  add column discounts_apply boolean not null default true,
  add column installments    integer not null default 1 check (installments between 1 and 12);

alter table public.player_fee_plans
  add column installments integer check (installments is null or installments between 1 and 12);

alter table public.players
  add column large_family       boolean not null default false,
  add column large_family_until date;

alter table public.charges
  add column discount_cents  integer not null default 0 check (discount_cents >= 0),
  add column discount_reason text check (discount_reason is null or char_length(discount_reason) <= 80),
  add column installment     smallint check (installment is null or installment between 1 and 12),
  add column installments    smallint check (installments is null or installments between 1 and 12),
  add check ((installment is null) = (installments is null) and (installment is null or installment <= installments));

-- ---------------------------------------------------------------------
-- 2. Hermanos
-- ---------------------------------------------------------------------
-- Family of every active player of the club and their place in it (1 =
-- the eldest). Two players are siblings when they share a guardian
-- account or the same contact e-mail, directly or through another
-- sibling. No permission check: only called by functions that check.
create or replace function private.club_sibling_ranks(p_club uuid)
returns table (player_id uuid, family_id text, family_size integer, family_rank integer)
language sql
stable
set search_path = ''
as $$
  with recursive active as (
    select p.id, p.birth_date, p.created_at
      from public.players p
     where p.club_id = p_club and p.status = 'active'
  ),
  keys as (
    select pg.player_id, 'g:' || pg.user_id::text as k
      from public.player_guardians pg
      join active a on a.id = pg.player_id
     where pg.club_id = p_club
    union
    select p.id, 'e:' || lower(btrim(p.contact_email))
      from public.players p
      join active a on a.id = p.id
     where p.contact_email is not null and btrim(p.contact_email) <> ''
  ),
  edges as (
    select distinct a.player_id as a, b.player_id as b
      from keys a join keys b on a.k = b.k and a.player_id <> b.player_id
  ),
  reach (root, member) as (
    select id, id from active
    union
    select r.root, e.b from reach r join edges e on e.a = r.member
  ),
  family as (
    select member, min(root::text) as family_id from reach group by member
  )
  select a.id,
         f.family_id,
         (count(*) over (partition by f.family_id))::integer,
         (row_number() over (partition by f.family_id order by a.birth_date asc nulls last, a.created_at, a.id))::integer
    from active a
    join family f on f.member = a.id;
$$;

-- The discount each active player gets on p_day: the biggest of the
-- rules that apply to them, with the text shown on the receipt.
create or replace function private.club_discounts(p_club uuid, p_day date)
returns table (player_id uuid, pct integer, reason text)
language sql
stable
set search_path = ''
as $$
  with s as (
    select coalesce(t.sibling_second_pct, 0) as second_pct,
           coalesce(t.sibling_third_pct, 0) as third_pct,
           coalesce(t.large_family_pct, 0) as large_pct
      from (select 1) one
      left join public.treasury_settings t on t.club_id = p_club
  ),
  options as (
    select r.player_id,
           case when r.family_rank = 2 then s.second_pct when r.family_rank >= 3 then s.third_pct else 0 end as pct,
           'hermanos' as why
      from private.club_sibling_ranks(p_club) r cross join s
    union all
    select p.id, s.large_pct, 'familia numerosa'
      from public.players p cross join s
     where p.club_id = p_club and p.status = 'active' and p.large_family
       and (p.large_family_until is null or p.large_family_until >= p_day)
  ),
  best as (
    select distinct on (o.player_id) o.player_id, o.pct, o.why
      from options o
     where o.pct > 0
     order by o.player_id, o.pct desc, o.why
  )
  select b.player_id, b.pct, left('Descuento ' || b.why || ' (−' || b.pct || ' %)', 80) from best b;
$$;

-- What the screens show (staff with treasury access): who counts as a
-- sibling and the discount each player would get today.
create or replace function public.club_discount_preview(p_club uuid)
returns table (player_id uuid, family_id text, family_size integer, family_rank integer, pct integer, reason text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz  text;
  v_day date;
begin
  if not (private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.read.all')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select c.timezone into v_tz from public.clubs c where c.id = p_club;
  v_day := (now() at time zone coalesce(v_tz, 'Atlantic/Canary'))::date;
  return query
    select r.player_id, r.family_id, r.family_size, r.family_rank, coalesce(d.pct, 0), d.reason
      from private.club_sibling_ranks(p_club) r
      left join private.club_discounts(p_club, v_day) d on d.player_id = r.player_id;
end;
$$;
revoke execute on function public.club_discount_preview(uuid) from public, anon;
grant execute on function public.club_discount_preview(uuid) to authenticated, service_role;
revoke execute on function private.club_sibling_ranks(uuid) from public, anon, authenticated;
revoke execute on function private.club_discounts(uuid, date) from public, anon, authenticated;
grant execute on function private.club_sibling_ranks(uuid) to service_role;
grant execute on function private.club_discounts(uuid, date) to service_role;

-- ---------------------------------------------------------------------
-- 3. Generación de recibos con descuentos y plazos
-- ---------------------------------------------------------------------
-- Same rules as before (idempotent, the period that contains p_day,
-- one-off fees once), plus:
--   * the discount of the player, when the plan admits it and the
--     assignment has no amount of its own;
--   * yearly and one-off fees split into monthly instalments: the first
--     carries the cents left over, each one is a charge of its own.
create or replace function private.generate_charges_for(p_club uuid, p_day date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due    integer;
  v_season integer;
  v_count  integer;
  v_more   integer;
begin
  select s.due_day, s.season_start_month into v_due, v_season from public.treasury_settings s where s.club_id = p_club;
  v_due := coalesce(v_due, 5);
  v_season := coalesce(v_season, 9);

  create temporary table if not exists pg_temp.gen_discounts (player_id uuid primary key, pct integer, reason text) on commit drop;
  truncate pg_temp.gen_discounts;
  insert into pg_temp.gen_discounts select * from private.club_discounts(p_club, p_day);

  -- Recurring fees: one charge per player, plan and period (or one per
  -- instalment, for yearly fees paid in several months).
  with base as (
    select pfp.club_id, pfp.player_id, fp.id as fee_plan_id, fp.kind, fp.name, fp.periodicity, x.period,
           coalesce(pfp.custom_amount_cents, fp.amount_cents) as gross,
           case when pfp.custom_amount_cents is null and fp.discounts_apply then coalesce(d.pct, 0) else 0 end as pct,
           case when pfp.custom_amount_cents is null and fp.discounts_apply then d.reason end as reason,
           case when fp.periodicity = 'yearly' then coalesce(pfp.installments, fp.installments) else 1 end as n
      from public.player_fee_plans pfp
      join public.fee_plans fp on fp.id = pfp.fee_plan_id and fp.club_id = pfp.club_id
      join public.players pl on pl.id = pfp.player_id and pl.club_id = pfp.club_id
      left join pg_temp.gen_discounts d on d.player_id = pfp.player_id
      cross join lateral (select private.period_start(fp.periodicity, p_day, v_season) as period) x
     where pfp.club_id = p_club
       and fp.active
       and fp.periodicity <> 'one_off'
       and pl.status = 'active'
       and pfp.starts_on < (x.period + make_interval(months => private.period_months(fp.periodicity)))::date
       and (pfp.ends_on is null or pfp.ends_on >= x.period)
  ),
  priced as (
    select b.*, b.gross - round(b.gross * b.pct / 100.0)::integer as net
      from base b
  ),
  split as (
    select p.*, case when p.net >= p.n then p.n else 1 end as parts from priced p where p.net > 0
  )
  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on, created_by,
                              discount_cents, discount_reason, installment, installments)
  select s.club_id, s.player_id, s.fee_plan_id,
         (s.period + make_interval(months => k - 1))::date,
         s.kind,
         left(s.name || ' ' || private.period_label(s.periodicity, s.period)
              || case when s.parts > 1 then ' (plazo ' || k || '/' || s.parts || ')' else '' end, 160),
         s.net / s.parts + case when k = 1 then s.net % s.parts else 0 end,
         (s.period + make_interval(months => k - 1))::date + (v_due - 1),
         auth.uid(),
         (s.gross - s.net) / s.parts + case when k = 1 then (s.gross - s.net) % s.parts else 0 end,
         s.reason,
         case when s.parts > 1 then k end,
         case when s.parts > 1 then s.parts end
    from split s
    cross join lateral generate_series(1, s.parts) k
  on conflict (player_id, fee_plan_id, period) do nothing;
  get diagnostics v_count = row_count;

  -- One-off fees: charged once the assignment has started (all its
  -- instalments at once, a month apart from the start date).
  with base as (
    select pfp.club_id, pfp.player_id, fp.id as fee_plan_id, fp.kind, fp.name, pfp.starts_on,
           coalesce(pfp.custom_amount_cents, fp.amount_cents) as gross,
           case when pfp.custom_amount_cents is null and fp.discounts_apply then coalesce(d.pct, 0) else 0 end as pct,
           case when pfp.custom_amount_cents is null and fp.discounts_apply then d.reason end as reason,
           coalesce(pfp.installments, fp.installments) as n
      from public.player_fee_plans pfp
      join public.fee_plans fp on fp.id = pfp.fee_plan_id and fp.club_id = pfp.club_id
      join public.players pl on pl.id = pfp.player_id and pl.club_id = pfp.club_id
      left join pg_temp.gen_discounts d on d.player_id = pfp.player_id
     where pfp.club_id = p_club
       and fp.active
       and fp.periodicity = 'one_off'
       and pl.status = 'active'
       and pfp.starts_on <= p_day
       and not exists (select 1 from public.charges c where c.player_id = pfp.player_id and c.fee_plan_id = fp.id)
  ),
  priced as (
    select b.*, b.gross - round(b.gross * b.pct / 100.0)::integer as net from base b
  ),
  split as (
    select p.*, case when p.net >= p.n then p.n else 1 end as parts from priced p where p.net > 0
  )
  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on, created_by,
                              discount_cents, discount_reason, installment, installments)
  select s.club_id, s.player_id, s.fee_plan_id,
         (date_trunc('month', s.starts_on) + make_interval(months => k - 1))::date,
         s.kind,
         left(s.name || case when s.parts > 1 then ' (plazo ' || k || '/' || s.parts || ')' else '' end, 160),
         s.net / s.parts + case when k = 1 then s.net % s.parts else 0 end,
         (s.starts_on + make_interval(months => k - 1))::date,
         auth.uid(),
         (s.gross - s.net) / s.parts + case when k = 1 then (s.gross - s.net) % s.parts else 0 end,
         s.reason,
         case when s.parts > 1 then k end,
         case when s.parts > 1 then s.parts end
    from split s
    cross join lateral generate_series(1, s.parts) k
  on conflict (player_id, fee_plan_id, period) do nothing;
  get diagnostics v_more = row_count;

  return v_count + v_more;
end;
$$;
-- Runs as the owner now (it reads guardians and settings to work out
-- discounts, whatever the caller may see). Only reachable through
-- public.generate_charges, which checks treasury.write, and the daily job.
revoke execute on function private.generate_charges_for(uuid, date) from public, anon;
grant execute on function private.generate_charges_for(uuid, date) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 4. Los listados de recibos llevan el descuento y el plazo
-- ---------------------------------------------------------------------
drop function public.club_charges(uuid, date, date);
create function public.club_charges(p_club uuid, p_from date, p_to date)
returns table (
  id              uuid,
  player_id       uuid,
  player_name     text,
  fee_plan_id     uuid,
  period          date,
  kind            public.fee_kind,
  description     text,
  amount_cents    integer,
  paid_cents      bigint,
  due_on          date,
  status          public.charge_status,
  voided_reason   text,
  notes           text,
  discount_cents  integer,
  discount_reason text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.player_id, pl.last_name || ', ' || pl.first_name, c.fee_plan_id, c.period, c.kind, c.description,
         c.amount_cents, coalesce((select sum(p.amount_cents) from public.payments p where p.charge_id = c.id), 0)::bigint,
         c.due_on, c.status, c.voided_reason, c.notes, c.discount_cents, c.discount_reason
    from public.charges c
    join public.players pl on pl.id = c.player_id and pl.club_id = c.club_id
   where c.club_id = p_club and c.due_on between p_from and p_to
   order by c.due_on, pl.last_name, pl.first_name, c.description;
$$;
revoke execute on function public.club_charges(uuid, date, date) from public, anon;
grant execute on function public.club_charges(uuid, date, date) to authenticated, service_role;
