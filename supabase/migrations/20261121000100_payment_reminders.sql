-- =====================================================================
-- Automation A · Payment reminders and the weekly treasury summary
--
-- Every night the cron asks the database which charges need a reminder:
--   before_3  3 days before the due date (a friendly heads-up)
--   after_3   3 days late
--   after_10  10 days late (the last one; after that the club decides)
-- Windows are a few days wide, so a night the cron does not run is caught
-- up the next one; a charge gets each stage at most once (and only the
-- latest stage that applies, never two on the same night).
--
-- Recipients: the family members linked to the player who receive club
-- communications, and the player's own account if they have one. Only
-- confirmed e-mail addresses.
--
-- On Mondays (club time) the people who manage payments (admins and roles
-- with treasury.write) get a summary: what is overdue, what falls due
-- this week and how many reminders went out. Once per club and week.
--
-- Clubs turn reminders on or off in Pagos › Ajustes (on by default).
-- Everything here runs with the service key from the cron; no user can
-- call these functions or read the bookkeeping tables.
-- =====================================================================

alter table public.treasury_settings
  add column payment_reminders boolean not null default true;

grant update (payment_reminders) on public.treasury_settings to authenticated;

-- What went out, so nothing is sent twice (private schema: never exposed by the API).
create table private.charge_reminders (
  club_id   uuid not null,
  charge_id uuid not null,
  stage     text not null check (stage in ('before_3', 'after_3', 'after_10')),
  sent_at   timestamptz not null default now(),
  primary key (charge_id, stage),
  foreign key (club_id, charge_id) references public.charges (club_id, id) on delete cascade
);
create index charge_reminders_club_idx on private.charge_reminders (club_id, sent_at);

create table private.treasury_digests (
  club_id uuid not null references public.clubs (id) on delete cascade,
  week    date not null,   -- the Monday, club time
  sent_at timestamptz not null default now(),
  primary key (club_id, week)
);

alter table private.charge_reminders enable row level security;
alter table private.treasury_digests enable row level security;
revoke all on private.charge_reminders from public, anon, authenticated;
revoke all on private.treasury_digests from public, anon, authenticated;
grant all on private.charge_reminders to service_role;
grant all on private.treasury_digests to service_role;

-- ---------------------------------------------------------------------
-- Reminders due tonight. Claims them (so a second run sends nothing) and
-- returns one row per charge and recipient.
-- ---------------------------------------------------------------------
create or replace function public.cron_payment_reminders()
returns table (
  club_id              uuid,
  slug                 text,
  club_name            text,
  charge_id            uuid,
  stage                text,
  description          text,
  amount_due_cents     integer,
  due_on               date,
  player_name          text,
  user_id              uuid,
  email                text,
  full_name            text,
  iban                 text,
  payment_instructions text
)
language sql
volatile
security definer
set search_path = ''
as $$
  with candidates as (
    select ch.id, ch.club_id,
           case
             when (cl.today - ch.due_on) between 10 and 20 then 'after_10'
             when (cl.today - ch.due_on) between 3 and 9 then 'after_3'
             when (ch.due_on - cl.today) between 1 and 3 then 'before_3'
           end as stage
      from public.charges ch
      join lateral (
        select c.id, (now() at time zone c.timezone)::date as today
          from public.clubs c
         where c.id = ch.club_id and c.status in ('trial', 'active')
      ) cl on true
      join public.treasury_settings s on s.club_id = ch.club_id and s.payment_reminders
     where ch.status in ('pending', 'partially_paid')
       and exists (select 1 from public.club_modules m
                    where m.club_id = ch.club_id and m.module_key = 'treasury' and m.enabled)
  ),
  claimed as (
    insert into private.charge_reminders (club_id, charge_id, stage)
    select c.club_id, c.id, c.stage
      from candidates c
     where c.stage is not null
       -- Only forward: a later stage is never followed by an earlier one.
       and not exists (
         select 1 from private.charge_reminders r
          where r.charge_id = c.id
            and array_position(array['before_3', 'after_3', 'after_10'], r.stage)
                >= array_position(array['before_3', 'after_3', 'after_10'], c.stage)
       )
    on conflict do nothing
    returning charge_reminders.club_id, charge_reminders.charge_id, charge_reminders.stage
  ),
  recipients as (
    select g.player_id, g.user_id
      from public.player_guardians g
     where g.receives_comms
    union
    select p.id, p.user_id from public.players p where p.user_id is not null
  )
  select cl.club_id, c.slug, b.display_name, ch.id, cl.stage, ch.description,
         (ch.amount_cents - coalesce((select sum(pa.amount_cents) from public.payments pa where pa.charge_id = ch.id), 0))::integer,
         ch.due_on,
         trim(p.first_name || ' ' || p.last_name),
         u.id, u.email::text, pr.full_name,
         s.iban, s.payment_instructions
    from claimed cl
    join public.charges ch on ch.id = cl.charge_id
    join public.clubs c on c.id = cl.club_id
    join public.club_branding b on b.club_id = cl.club_id
    join public.treasury_settings s on s.club_id = cl.club_id
    join public.players p on p.id = ch.player_id and p.club_id = ch.club_id
    join recipients rc on rc.player_id = p.id
    join public.club_members m on m.club_id = cl.club_id and m.user_id = rc.user_id and m.status = 'active'
    join auth.users u on u.id = rc.user_id and u.email is not null and u.email_confirmed_at is not null
    left join public.profiles pr on pr.id = u.id;
$$;

revoke execute on function public.cron_payment_reminders() from public, anon, authenticated;
grant execute on function public.cron_payment_reminders() to service_role;

-- ---------------------------------------------------------------------
-- Monday summary for whoever manages payments. Claims the week per club
-- and returns one row per recipient; a club with nothing overdue and
-- nothing due this week gets no e-mail.
-- ---------------------------------------------------------------------
create or replace function public.cron_treasury_digest()
returns table (
  club_id          uuid,
  slug             text,
  club_name        text,
  user_id          uuid,
  email            text,
  full_name        text,
  overdue_count    integer,
  overdue_cents    bigint,
  week_count       integer,
  week_cents       bigint,
  reminders_7d     integer
)
language sql
volatile
security definer
set search_path = ''
as $$
  with clubs as (
    select c.id, c.slug, (now() at time zone c.timezone)::date as today
      from public.clubs c
      join public.treasury_settings s on s.club_id = c.id and s.payment_reminders
     where c.status in ('trial', 'active')
       and extract(isodow from (now() at time zone c.timezone)) = 1
       and exists (select 1 from public.club_modules m
                    where m.club_id = c.id and m.module_key = 'treasury' and m.enabled)
  ),
  open_charges as (
    select ch.club_id, ch.due_on,
           ch.amount_cents - coalesce((select sum(pa.amount_cents) from public.payments pa where pa.charge_id = ch.id), 0) as due
      from public.charges ch
      join clubs cl on cl.id = ch.club_id
     where ch.status in ('pending', 'partially_paid')
  ),
  totals as (
    select cl.id, cl.slug, cl.today,
           count(*) filter (where o.due_on < cl.today)::integer as overdue_count,
           coalesce(sum(o.due) filter (where o.due_on < cl.today), 0)::bigint as overdue_cents,
           count(*) filter (where o.due_on between cl.today and cl.today + 6)::integer as week_count,
           coalesce(sum(o.due) filter (where o.due_on between cl.today and cl.today + 6), 0)::bigint as week_cents,
           (select count(*)::integer from private.charge_reminders r
             where r.club_id = cl.id and r.sent_at > now() - interval '7 days') as reminders_7d
      from clubs cl
      left join open_charges o on o.club_id = cl.id
     group by cl.id, cl.slug, cl.today
  ),
  claimed as (
    insert into private.treasury_digests (club_id, week)
    select t.id, t.today from totals t
     where t.overdue_count > 0 or t.week_count > 0
    on conflict do nothing
    returning treasury_digests.club_id
  )
  select t.id, t.slug, b.display_name, u.id, u.email::text, pr.full_name,
         t.overdue_count, t.overdue_cents, t.week_count, t.week_cents, t.reminders_7d
    from claimed cl
    join totals t on t.id = cl.club_id
    join public.club_branding b on b.club_id = t.id
    join public.club_members m on m.club_id = t.id and m.status = 'active'
     and (m.role = 'admin' or exists (select 1 from public.club_role_permissions crp
                                       where crp.club_id = m.club_id and crp.role_key = m.role
                                         and crp.permission_key = 'treasury.write'))
    join auth.users u on u.id = m.user_id and u.email is not null and u.email_confirmed_at is not null
    left join public.profiles pr on pr.id = u.id;
$$;

revoke execute on function public.cron_treasury_digest() from public, anon, authenticated;
grant execute on function public.cron_treasury_digest() to service_role;

-- The log only exists to avoid sending twice: entries older than a year
-- go with the nightly cleanup.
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
  return v_n + v_m + v_r;
end;
$$;

revoke execute on function public.cron_cleanup() from public, anon, authenticated;
grant execute on function public.cron_cleanup() to service_role;
