-- =====================================================================
-- 1500 · Phase 8: treasury
--   * per-club settings: automatic charges, due day, season start,
--     details printed on receipts and shown to families;
--   * charges for every periodicity (monthly, quarterly, yearly by
--     season, one-off), by hand or by the daily job;
--   * a charge's status only changes through payments or the
--     waive/cancel/reopen functions (no direct writes);
--   * payments are immutable, never exceed what is due, and get a
--     receipt number per club;
--   * bulk one-off charges and read models for the screens.
-- No card processing: payments are recorded by the club.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------
create table public.treasury_settings (
  club_id              uuid primary key references public.clubs (id) on delete cascade,
  auto_charges         boolean not null default true,
  due_day              integer not null default 5 check (due_day between 1 and 28),
  season_start_month   integer not null default 9 check (season_start_month between 1 and 12),
  legal_name           text check (legal_name is null or char_length(legal_name) <= 160),
  tax_id               text check (tax_id is null or char_length(tax_id) <= 20),
  iban                 text check (iban is null or iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$'),
  payment_instructions text check (payment_instructions is null or char_length(payment_instructions) <= 400),
  updated_at           timestamptz not null default now()
);

insert into public.treasury_settings (club_id) select id from public.clubs on conflict do nothing;

create or replace function private.club_treasury_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.treasury_settings (club_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;
create trigger clubs_treasury_settings after insert on public.clubs
  for each row execute function private.club_treasury_settings();

create trigger treasury_settings_set_updated_at before update on public.treasury_settings
  for each row execute function private.set_updated_at();
create trigger treasury_settings_prevent_club_change before update of club_id on public.treasury_settings
  for each row execute function private.prevent_club_change();
create trigger audit_treasury_settings after insert or update or delete on public.treasury_settings
  for each row execute function private.audit('full');

alter table public.treasury_settings enable row level security;
-- Every member reads them: families see the bank details and the receipt header.
create policy "treasury_settings: members read" on public.treasury_settings
  for select to authenticated using (private.has_module(club_id, 'treasury') and private.is_member(club_id));
create policy "treasury_settings: admins update" on public.treasury_settings
  for update to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'club.manage'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'club.manage'));
revoke all on public.treasury_settings from anon, authenticated;
grant select on public.treasury_settings to authenticated;
grant update (auto_charges, due_day, season_start_month, legal_name, tax_id, iban, payment_instructions)
  on public.treasury_settings to authenticated;
grant all on public.treasury_settings to service_role;

-- ---------------------------------------------------------------------
-- 2. Charges: notes, why they were voided, and no direct status writes
-- ---------------------------------------------------------------------
alter table public.charges
  add column notes         text check (notes is null or char_length(notes) <= 280),
  add column voided_reason text check (voided_reason is null or char_length(voided_reason) <= 160);

revoke insert, update on public.charges from authenticated;
grant insert (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on, created_by, notes)
  on public.charges to authenticated;
grant update (description, due_on, notes) on public.charges to authenticated;

-- ---------------------------------------------------------------------
-- 3. Payments: immutable, never more than what is due, numbered
-- ---------------------------------------------------------------------
alter table public.payments add column receipt_number integer;

update public.payments p
   set receipt_number = n.rn
  from (select id, row_number() over (partition by club_id order by created_at, id) as rn from public.payments) n
 where n.id = p.id;

-- Set by the trigger below; the default only keeps the column optional for clients.
alter table public.payments alter column receipt_number set default 0;
alter table public.payments alter column receipt_number set not null;
alter table public.payments add constraint payments_receipt_unique unique (club_id, receipt_number);

revoke insert, update on public.payments from authenticated;
grant insert (club_id, charge_id, amount_cents, paid_on, method, reference, recorded_by) on public.payments to authenticated;

create or replace function private.payment_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_amount integer;
  v_status public.charge_status;
  v_paid   bigint;
begin
  select c.amount_cents, c.status into v_amount, v_status
    from public.charges c where c.id = new.charge_id and c.club_id = new.club_id for update;
  if not found then
    return new;  -- the foreign key reports it
  end if;
  if v_status in ('waived', 'cancelled') then
    raise exception 'cannot register a payment on a % charge', v_status using errcode = '22023';
  end if;
  select coalesce(sum(p.amount_cents), 0) into v_paid from public.payments p where p.charge_id = new.charge_id;
  if v_paid + new.amount_cents > v_amount then
    raise exception 'payment exceeds the amount due' using errcode = '22023';
  end if;
  -- One receipt sequence per club; the settings row serialises concurrent payments.
  perform 1 from public.treasury_settings s where s.club_id = new.club_id for update;
  select coalesce(max(p.receipt_number), 0) + 1 into new.receipt_number
    from public.payments p where p.club_id = new.club_id;
  return new;
end;
$$;
create trigger payments_before_insert before insert on public.payments
  for each row execute function private.payment_before_insert();

-- ---------------------------------------------------------------------
-- 4. Balances: a waived charge counts only what was actually paid
-- ---------------------------------------------------------------------
create or replace view public.player_balances
with (security_invoker = true)
as
select c.club_id,
       c.player_id,
       coalesce(sum(case c.status when 'cancelled' then 0
                                  when 'waived' then coalesce(p.paid_cents, 0)
                                  else c.amount_cents end), 0)::bigint as charged_cents,
       coalesce(sum(p.paid_cents), 0)::bigint as paid_cents,
       (coalesce(sum(case c.status when 'cancelled' then 0
                                   when 'waived' then coalesce(p.paid_cents, 0)
                                   else c.amount_cents end), 0)
        - coalesce(sum(p.paid_cents), 0))::bigint as balance_cents,
       count(*) filter (where c.status in ('pending', 'partially_paid') and c.due_on < current_date) as overdue_charges
  from public.charges c
  left join lateral (
    select sum(pa.amount_cents) as paid_cents from public.payments pa where pa.charge_id = c.id
  ) p on true
 group by c.club_id, c.player_id;

-- ---------------------------------------------------------------------
-- 5. Generating charges for every periodicity
-- ---------------------------------------------------------------------
-- First day of the period that contains p_day. Quarters and years follow
-- the club's season (a season starting in September has quarters
-- Sep–Nov, Dec–Feb, Mar–May, Jun–Aug).
create or replace function private.period_start(p_periodicity public.fee_periodicity, p_day date, p_season_month integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select case p_periodicity
    when 'monthly' then m
    when 'quarterly' then (m - make_interval(months => ((extract(month from p_day)::int - p_season_month + 12) % 12) % 3))::date
    when 'yearly' then (m - make_interval(months => (extract(month from p_day)::int - p_season_month + 12) % 12))::date
    else null
  end
  from (select make_date(extract(year from p_day)::int, extract(month from p_day)::int, 1) as m) x;
$$;

create or replace function private.period_months(p_periodicity public.fee_periodicity)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_periodicity when 'monthly' then 1 when 'quarterly' then 3 when 'yearly' then 12 else 0 end;
$$;

create or replace function private.period_label(p_periodicity public.fee_periodicity, p_period date)
returns text
language sql
stable
set search_path = ''
as $$
  select case p_periodicity
    when 'monthly' then to_char(p_period, 'MM/YYYY')
    when 'quarterly' then to_char(p_period, 'MM/YYYY') || '–' || to_char(p_period + interval '2 months', 'MM/YYYY')
    when 'yearly' then 'temporada ' || to_char(p_period, 'YYYY') || '/' || to_char(p_period + interval '1 year', 'YY')
    else to_char(p_period, 'MM/YYYY')
  end;
$$;

-- Charges of the period containing p_day for every active assignment.
-- No permission check: called by generate_charges (which checks) and by
-- the daily job. Runs with the caller's rights. Idempotent.
create or replace function private.generate_charges_for(p_club uuid, p_day date)
returns integer
language plpgsql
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

  -- Recurring fees: one charge per player, plan and period.
  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on, created_by)
  select pfp.club_id, pfp.player_id, fp.id, x.period, fp.kind,
         left(fp.name || ' ' || private.period_label(fp.periodicity, x.period), 160),
         coalesce(pfp.custom_amount_cents, fp.amount_cents),
         x.period + (v_due - 1),
         auth.uid()
    from public.player_fee_plans pfp
    join public.fee_plans fp on fp.id = pfp.fee_plan_id and fp.club_id = pfp.club_id
    join public.players pl on pl.id = pfp.player_id and pl.club_id = pfp.club_id
    cross join lateral (select private.period_start(fp.periodicity, p_day, v_season) as period) x
   where pfp.club_id = p_club
     and fp.active
     and fp.periodicity <> 'one_off'
     and pl.status = 'active'
     and pfp.starts_on < (x.period + make_interval(months => private.period_months(fp.periodicity)))::date
     and (pfp.ends_on is null or pfp.ends_on >= x.period)
     and coalesce(pfp.custom_amount_cents, fp.amount_cents) > 0
  on conflict (player_id, fee_plan_id, period) do nothing;
  get diagnostics v_count = row_count;

  -- One-off fees: a single charge once the assignment has started.
  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on, created_by)
  select pfp.club_id, pfp.player_id, fp.id, date_trunc('month', pfp.starts_on)::date, fp.kind,
         fp.name, coalesce(pfp.custom_amount_cents, fp.amount_cents), pfp.starts_on, auth.uid()
    from public.player_fee_plans pfp
    join public.fee_plans fp on fp.id = pfp.fee_plan_id and fp.club_id = pfp.club_id
    join public.players pl on pl.id = pfp.player_id and pl.club_id = pfp.club_id
   where pfp.club_id = p_club
     and fp.active
     and fp.periodicity = 'one_off'
     and pl.status = 'active'
     and pfp.starts_on <= p_day
     and coalesce(pfp.custom_amount_cents, fp.amount_cents) > 0
     and not exists (select 1 from public.charges c where c.player_id = pfp.player_id and c.fee_plan_id = fp.id)
  on conflict (player_id, fee_plan_id, period) do nothing;
  get diagnostics v_more = row_count;

  return v_count + v_more;
end;
$$;

create or replace function public.generate_charges(p_club uuid, p_day date default null)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day date := p_day;
begin
  if not (private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if v_day is null then
    select (now() at time zone c.timezone)::date into v_day from public.clubs c where c.id = p_club;
  end if;
  return private.generate_charges_for(p_club, v_day);
end;
$$;

-- Daily job (service_role only): today's periods in each club's timezone.
create or replace function public.cron_generate_charges()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  r record;
begin
  for r in
    select c.id, (now() at time zone c.timezone)::date as today
      from public.clubs c
      join public.treasury_settings s on s.club_id = c.id and s.auto_charges
     where c.status in ('trial', 'active')
       and exists (select 1 from public.club_modules m where m.club_id = c.id and m.module_key = 'treasury' and m.enabled)
  loop
    v_total := v_total + private.generate_charges_for(r.id, r.today);
  end loop;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Bulk one-off charges, waive / cancel / reopen
-- ---------------------------------------------------------------------
create or replace function public.create_charges(
  p_club        uuid,
  p_players     uuid[],
  p_description text,
  p_kind        public.fee_kind,
  p_amount      integer,
  p_due         date,
  p_notes       text default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not (private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if coalesce(array_length(p_players, 1), 0) = 0 or array_length(p_players, 1) > 1000 then
    raise exception 'choose between 1 and 1000 players' using errcode = '22023';
  end if;
  insert into public.charges (club_id, player_id, kind, description, amount_cents, due_on, created_by, notes)
  select p_club, pl.id, p_kind, p_description, p_amount, p_due, auth.uid(), nullif(p_notes, '')
    from public.players pl
   where pl.club_id = p_club and pl.id = any (p_players);
  get diagnostics v_count = row_count;
  if v_count <> (select count(distinct x) from unnest(p_players) x) then
    raise exception 'some players are not in this club' using errcode = '22023';
  end if;
  return v_count;
end;
$$;

create or replace function public.void_charge(p_charge uuid, p_status public.charge_status, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
  v_paid bigint;
begin
  select c.club_id into v_club from public.charges c where c.id = p_charge;
  if v_club is null or not (private.has_module(v_club, 'treasury') and private.has_permission(v_club, 'treasury.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_status not in ('waived', 'cancelled') then
    raise exception 'a charge can only be waived or cancelled' using errcode = '22023';
  end if;
  select coalesce(sum(p.amount_cents), 0) into v_paid from public.payments p where p.charge_id = p_charge;
  if p_status = 'cancelled' and v_paid > 0 then
    raise exception 'a charge with payments cannot be cancelled' using errcode = '22023';
  end if;
  update public.charges
     set status = p_status, voided_reason = nullif(left(p_reason, 160), '')
   where id = p_charge and status in ('pending', 'partially_paid');
  if not found then
    raise exception 'only pending charges can be waived or cancelled' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.reopen_charge(p_charge uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club   uuid;
  v_amount integer;
  v_paid   bigint;
begin
  select c.club_id, c.amount_cents into v_club, v_amount from public.charges c where c.id = p_charge;
  if v_club is null or not (private.has_module(v_club, 'treasury') and private.has_permission(v_club, 'treasury.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select coalesce(sum(p.amount_cents), 0) into v_paid from public.payments p where p.charge_id = p_charge;
  update public.charges
     set status = case when v_paid >= v_amount then 'paid'::public.charge_status
                       when v_paid > 0 then 'partially_paid'::public.charge_status
                       else 'pending'::public.charge_status end,
         voided_reason = null
   where id = p_charge and status in ('waived', 'cancelled');
  if not found then
    raise exception 'only waived or cancelled charges can be reopened' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Read models (security invoker: RLS decides what comes back)
-- ---------------------------------------------------------------------
-- Charges in a due-date range with the player's name and what is paid.
create or replace function public.club_charges(p_club uuid, p_from date, p_to date)
returns table (
  id            uuid,
  player_id     uuid,
  player_name   text,
  fee_plan_id   uuid,
  period        date,
  kind          public.fee_kind,
  description   text,
  amount_cents  integer,
  paid_cents    bigint,
  due_on        date,
  status        public.charge_status,
  voided_reason text,
  notes         text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.player_id, pl.last_name || ', ' || pl.first_name, c.fee_plan_id, c.period, c.kind, c.description,
         c.amount_cents, coalesce((select sum(p.amount_cents) from public.payments p where p.charge_id = c.id), 0)::bigint,
         c.due_on, c.status, c.voided_reason, c.notes
    from public.charges c
    join public.players pl on pl.id = c.player_id and pl.club_id = c.club_id
   where c.club_id = p_club and c.due_on between p_from and p_to
   order by c.due_on, pl.last_name, pl.first_name, c.description;
$$;

-- Totals for the dashboard: what was due in the range, what was
-- collected in it, and everything overdue up to today.
create or replace function public.treasury_summary(p_club uuid, p_from date, p_to date)
returns table (
  due_cents         bigint,
  due_paid_cents    bigint,
  collected_cents   bigint,
  payments          bigint,
  overdue_cents     bigint,
  overdue_players   bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with live as (
    select c.*, coalesce((select sum(p.amount_cents) from public.payments p where p.charge_id = c.id), 0) as paid
      from public.charges c
     where c.club_id = p_club and c.status not in ('cancelled', 'waived')
  )
  select
    coalesce((select sum(amount_cents) from live where due_on between p_from and p_to), 0)::bigint,
    coalesce((select sum(paid) from live where due_on between p_from and p_to), 0)::bigint,
    coalesce((select sum(p.amount_cents) from public.payments p where p.club_id = p_club and p.paid_on between p_from and p_to), 0)::bigint,
    (select count(*) from public.payments p where p.club_id = p_club and p.paid_on between p_from and p_to),
    coalesce((select sum(amount_cents - paid) from live where due_on < current_date and status in ('pending', 'partially_paid')), 0)::bigint,
    (select count(distinct player_id) from live where due_on < current_date and status in ('pending', 'partially_paid'));
$$;

-- Players with overdue charges, most owed first.
create or replace function public.treasury_debtors(p_club uuid)
returns table (
  player_id     uuid,
  player_name   text,
  overdue_cents bigint,
  charges       bigint,
  oldest_due    date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.player_id, pl.last_name || ', ' || pl.first_name,
         sum(c.amount_cents - coalesce((select sum(p.amount_cents) from public.payments p where p.charge_id = c.id), 0))::bigint,
         count(*), min(c.due_on)
    from public.charges c
    join public.players pl on pl.id = c.player_id and pl.club_id = c.club_id
   where c.club_id = p_club and c.status in ('pending', 'partially_paid') and c.due_on < current_date
   group by c.player_id, pl.last_name, pl.first_name
   order by 3 desc, 2;
$$;

-- Payments in a range with charge and player, for the dashboard and the export.
create or replace function public.club_payments(p_club uuid, p_from date, p_to date)
returns table (
  id             uuid,
  receipt_number integer,
  paid_on        date,
  amount_cents   integer,
  method         public.payment_method,
  reference      text,
  charge_id      uuid,
  description    text,
  player_id      uuid,
  player_name    text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.receipt_number, p.paid_on, p.amount_cents, p.method, p.reference, c.id, c.description,
         pl.id, pl.last_name || ', ' || pl.first_name
    from public.payments p
    join public.charges c on c.id = p.charge_id and c.club_id = p.club_id
    join public.players pl on pl.id = c.player_id and pl.club_id = c.club_id
   where p.club_id = p_club and p.paid_on between p_from and p_to
   order by p.paid_on desc, p.receipt_number desc;
$$;

-- ---------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.cron_generate_charges() from public, anon, authenticated;
grant execute on function public.cron_generate_charges() to service_role;

revoke execute on function public.generate_charges(uuid, date) from public, anon;
revoke execute on function public.create_charges(uuid, uuid[], text, public.fee_kind, integer, date, text) from public, anon;
revoke execute on function public.void_charge(uuid, public.charge_status, text) from public, anon;
revoke execute on function public.reopen_charge(uuid) from public, anon;
revoke execute on function public.club_charges(uuid, date, date) from public, anon;
revoke execute on function public.treasury_summary(uuid, date, date) from public, anon;
revoke execute on function public.treasury_debtors(uuid) from public, anon;
revoke execute on function public.club_payments(uuid, date, date) from public, anon;
grant execute on function public.generate_charges(uuid, date) to authenticated, service_role;
grant execute on function public.create_charges(uuid, uuid[], text, public.fee_kind, integer, date, text) to authenticated, service_role;
grant execute on function public.void_charge(uuid, public.charge_status, text) to authenticated, service_role;
grant execute on function public.reopen_charge(uuid) to authenticated, service_role;
grant execute on function public.club_charges(uuid, date, date) to authenticated, service_role;
grant execute on function public.treasury_summary(uuid, date, date) to authenticated, service_role;
grant execute on function public.treasury_debtors(uuid) to authenticated, service_role;
grant execute on function public.club_payments(uuid, date, date) to authenticated, service_role;

revoke select on public.player_balances from anon;
grant select on public.player_balances to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
