-- =====================================================================
-- 0700 · Treasury (module D "treasury")
-- Records what each player owes the club and what they paid. No card
-- processing. Money is stored as integer cents.
-- Coaches never see treasury data; families see only their own.
-- =====================================================================

create type public.fee_kind as enum ('membership_fee', 'license', 'competition_entry', 'one_off', 'other');
create type public.fee_periodicity as enum ('monthly', 'quarterly', 'yearly', 'one_off');
create type public.charge_status as enum ('pending', 'partially_paid', 'paid', 'waived', 'cancelled');
create type public.payment_method as enum ('cash', 'bank_transfer', 'card_external', 'online', 'other');

create table public.fee_plans (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  kind         public.fee_kind not null default 'membership_fee',
  periodicity  public.fee_periodicity not null default 'monthly',
  amount_cents integer not null check (amount_cents >= 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (club_id, name),
  unique (club_id, id)
);

-- A fee plan assigned to a player, optionally with a custom amount
-- (scholarships, sibling discounts) — Auria's player_fees.
create table public.player_fee_plans (
  id                  uuid primary key default gen_random_uuid(),
  club_id             uuid not null,
  player_id           uuid not null,
  fee_plan_id         uuid not null,
  custom_amount_cents integer check (custom_amount_cents >= 0),
  starts_on           date not null default current_date,
  ends_on             date,
  created_at          timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, fee_plan_id) references public.fee_plans (club_id, id) on delete restrict,
  unique (club_id, id)
);

create index player_fee_plans_player_idx on public.player_fee_plans (player_id);

create table public.charges (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null,
  player_id    uuid not null,
  fee_plan_id  uuid,
  period       date check (period is null or extract(day from period) = 1),  -- first day of the month
  kind         public.fee_kind not null,
  description  text not null check (char_length(description) between 1 and 160),
  amount_cents integer not null check (amount_cents > 0),
  due_on       date not null,
  status       public.charge_status not null default 'pending',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, fee_plan_id) references public.fee_plans (club_id, id) on delete set null (fee_plan_id),
  unique (player_id, fee_plan_id, period),   -- one monthly charge per plan and month
  unique (club_id, id)
);

create index charges_club_status_idx on public.charges (club_id, status, due_on);
create index charges_player_idx on public.charges (player_id);

create trigger charges_set_updated_at before update on public.charges
  for each row execute function private.set_updated_at();

create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null,
  charge_id    uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  paid_on      date not null default current_date,
  method       public.payment_method not null,
  reference    text check (reference is null or char_length(reference) <= 120),
  recorded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  foreign key (club_id, charge_id) references public.charges (club_id, id) on delete cascade,
  unique (club_id, id)
);

create index payments_charge_idx on public.payments (charge_id);

-- A charge's status follows its payments. Payments on waived or
-- cancelled charges are rejected.
create or replace function private.refresh_charge_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_charge uuid := coalesce(new.charge_id, old.charge_id);
  v_amount integer;
  v_status public.charge_status;
  v_paid   bigint;
begin
  select c.amount_cents, c.status into v_amount, v_status
    from public.charges c where c.id = v_charge for update;

  if not found then
    return null;  -- charge deleted (cascade)
  end if;

  if v_status in ('waived', 'cancelled') then
    if tg_op = 'INSERT' then
      raise exception 'cannot register a payment on a % charge', v_status using errcode = '22023';
    end if;
    return null;
  end if;

  select coalesce(sum(p.amount_cents), 0) into v_paid from public.payments p where p.charge_id = v_charge;

  update public.charges
     set status = case
                    when v_paid >= v_amount then 'paid'::public.charge_status
                    when v_paid > 0 then 'partially_paid'::public.charge_status
                    else 'pending'::public.charge_status
                  end
   where id = v_charge;

  return null;
end;
$$;

create trigger payments_refresh_charge
  after insert or update or delete on public.payments
  for each row execute function private.refresh_charge_status();

-- Balance per player. security_invoker = the caller's RLS applies.
create view public.player_balances
with (security_invoker = true)
as
select c.club_id,
       c.player_id,
       coalesce(sum(c.amount_cents) filter (where c.status not in ('waived', 'cancelled')), 0)::bigint as charged_cents,
       coalesce(sum(p.paid_cents), 0)::bigint as paid_cents,
       (coalesce(sum(c.amount_cents) filter (where c.status not in ('waived', 'cancelled')), 0)
        - coalesce(sum(p.paid_cents), 0))::bigint as balance_cents,
       count(*) filter (where c.status in ('pending', 'partially_paid') and c.due_on < current_date) as overdue_charges
  from public.charges c
  left join lateral (
    select sum(pa.amount_cents) as paid_cents from public.payments pa where pa.charge_id = c.id
  ) p on true
 group by c.club_id, c.player_id;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.fee_plans        enable row level security;
alter table public.player_fee_plans enable row level security;
alter table public.charges          enable row level security;
alter table public.payments         enable row level security;

create policy "fee_plans: treasury read" on public.fee_plans
  for select to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.read.all'));
create policy "fee_plans: treasury write" on public.fee_plans
  for all to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));

create policy "player_fee_plans: treasury or family read" on public.player_fee_plans
  for select to authenticated
  using (private.has_module(club_id, 'treasury')
         and (private.has_permission(club_id, 'treasury.read.all') or private.is_family_of(player_id)));
create policy "player_fee_plans: treasury write" on public.player_fee_plans
  for all to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));

create policy "charges: treasury or family read" on public.charges
  for select to authenticated
  using (private.has_module(club_id, 'treasury')
         and (private.has_permission(club_id, 'treasury.read.all') or private.is_family_of(player_id)));
create policy "charges: treasury write" on public.charges
  for all to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));

create policy "payments: treasury or family read" on public.payments
  for select to authenticated
  using (
    private.has_module(club_id, 'treasury')
    and (
      private.has_permission(club_id, 'treasury.read.all')
      or exists (select 1 from public.charges c where c.id = charge_id and private.is_family_of(c.player_id))
    )
  );
create policy "payments: treasury write" on public.payments
  for all to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write')
              and recorded_by = (select auth.uid()));

-- =====================================================================
-- Monthly charge generation. Idempotent per player, plan and month.
-- =====================================================================
create or replace function public.generate_monthly_charges(p_club uuid, p_period date, p_due_day integer default 5)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_period date := date_trunc('month', p_period)::date;
  v_end    date := (date_trunc('month', p_period) + interval '1 month - 1 day')::date;
  v_count  integer;
begin
  if not (private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_due_day not between 1 and 28 then
    raise exception 'due day must be between 1 and 28' using errcode = '22023';
  end if;

  insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on, created_by)
  select pfp.club_id, pfp.player_id, fp.id, v_period, fp.kind,
         fp.name || ' ' || to_char(v_period, 'MM/YYYY'),
         coalesce(pfp.custom_amount_cents, fp.amount_cents),
         v_period + (p_due_day - 1),
         auth.uid()
    from public.player_fee_plans pfp
    join public.fee_plans fp on fp.id = pfp.fee_plan_id and fp.club_id = pfp.club_id
    join public.players pl on pl.id = pfp.player_id and pl.club_id = pfp.club_id
   where pfp.club_id = p_club
     and fp.active
     and fp.periodicity = 'monthly'
     and pl.status = 'active'
     and pfp.starts_on <= v_end
     and (pfp.ends_on is null or pfp.ends_on >= v_period)
     and coalesce(pfp.custom_amount_cents, fp.amount_cents) > 0
  on conflict (player_id, fee_plan_id, period) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
