-- =====================================================================
-- 2100 · Phase 11: fixes from the independent security audit
--   1. leaving or being removed from a club ends the family links;
--   2. a suspended member cannot reactivate themselves with an old
--      invitation, and suspension cancels pending invitations;
--   3. revoking an invitation or a consent is final;
--   4. coaches only add their own hours (never edit them, never
--      pretend they are automatic); hours from attendance are only
--      credited once the session has started;
--   5. entry fees (which create charges) need treasury.write;
--      tournaments and announcements record their real author;
--   6. nobody invites themselves as a family member to see treasury;
--   7. receipt numbers are never reused; charges are never deleted;
--   8. the logo path has one exact shape;
--   9. limits inside the database too, for calls that skip the app;
--  10. indexes for lookups that had none.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Membership ends → family links end
-- ---------------------------------------------------------------------
create or replace function private.member_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only once the person has no role left in the club.
  if not exists (select 1 from public.club_members m where m.club_id = old.club_id and m.user_id = old.user_id) then
    delete from public.player_guardians where club_id = old.club_id and user_id = old.user_id;
    update public.players set user_id = null where club_id = old.club_id and user_id = old.user_id;
  elsif old.role = 'guardian'
        and not exists (select 1 from public.club_members m where m.club_id = old.club_id and m.user_id = old.user_id and m.role = 'guardian') then
    delete from public.player_guardians where club_id = old.club_id and user_id = old.user_id;
  elsif old.role = 'player'
        and not exists (select 1 from public.club_members m where m.club_id = old.club_id and m.user_id = old.user_id and m.role = 'player') then
    update public.players set user_id = null where club_id = old.club_id and user_id = old.user_id;
  end if;
  return null;
end;
$$;
create trigger club_members_left after delete on public.club_members
  for each row execute function private.member_left();

-- Links left behind by people removed before this migration.
delete from public.player_guardians pg
 where not exists (select 1 from public.club_members m where m.club_id = pg.club_id and m.user_id = pg.user_id and m.role = 'guardian');
update public.players p set user_id = null
 where p.user_id is not null
   and not exists (select 1 from public.club_members m where m.club_id = p.club_id and m.user_id = p.user_id and m.role = 'player');

-- ---------------------------------------------------------------------
-- 2. Suspension
-- ---------------------------------------------------------------------
create or replace function private.member_suspended()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitations i
     set revoked_at = now()
    from auth.users u
   where u.id = new.user_id
     and i.club_id = new.club_id
     and lower(i.email) = lower(u.email)
     and i.accepted_at is null and i.revoked_at is null;
  return null;
end;
$$;
create trigger club_members_suspended after update of status on public.club_members
  for each row when (new.status = 'suspended' and old.status <> 'suspended')
  execute function private.member_suspended();

-- Nobody lifts their own suspension, for example by accepting an old
-- invitation (same role) or a new one (another role).
create or replace function private.no_self_reactivation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.user_id = auth.uid()
     and ((tg_op = 'UPDATE' and old.status = 'suspended' and new.status <> 'suspended')
          or (tg_op = 'INSERT' and exists (select 1 from public.club_members m
                                            where m.club_id = new.club_id and m.user_id = new.user_id and m.status = 'suspended'))) then
    raise exception 'your membership of this club is suspended' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger club_members_no_self_reactivation before insert or update of status on public.club_members
  for each row execute function private.no_self_reactivation();

-- ---------------------------------------------------------------------
-- 3. Revocations are final
-- ---------------------------------------------------------------------
create or replace function private.revocation_is_final()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'a revocation cannot be undone' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger invitations_revocation_final before update of revoked_at on public.invitations
  for each row execute function private.revocation_is_final();
create trigger consents_revocation_final before update of revoked_at on public.consents
  for each row execute function private.revocation_is_final();

-- ---------------------------------------------------------------------
-- 4. Coach hours
-- ---------------------------------------------------------------------
drop policy "coach_hours: own or managers write" on public.coach_hours;
create policy "coach_hours: own add" on public.coach_hours
  for insert to authenticated
  with check (private.has_module(club_id, 'coaches')
              and private.is_own_member(member_id)
              and created_by = (select auth.uid())
              and session_id is null
              and worked_on <= current_date + 1);
create policy "coach_hours: managers write" on public.coach_hours
  for all to authenticated
  using (private.has_module(club_id, 'coaches') and private.has_permission(club_id, 'coaches.manage'))
  with check (private.has_module(club_id, 'coaches') and private.has_permission(club_id, 'coaches.manage'));

create or replace function private.session_attendance_taken()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.training_sessions;
begin
  select * into v_s from public.training_sessions where id = new.session_id;
  -- Attendance can be taken up to an hour early; before that nothing
  -- is completed and nobody is credited.
  if v_s.starts_at > now() + interval '1 hour' then
    return null;
  end if;
  if v_s.status = 'scheduled' then
    update public.training_sessions set status = 'completed' where id = v_s.id;
  end if;
  insert into public.coach_hours (club_id, member_id, session_id, worked_on, minutes)
  select v_s.club_id, m.id, v_s.id,
         (v_s.starts_at at time zone c.timezone)::date,
         greatest(1, least(1440, (extract(epoch from (v_s.ends_at - v_s.starts_at)) / 60)::integer))
    from public.clubs c
    join public.club_members m on m.club_id = c.id and m.status = 'active'
   where c.id = v_s.club_id
     and exists (select 1 from public.club_modules cm where cm.club_id = c.id and cm.module_key = 'coaches' and cm.enabled)
     and (
       m.id = v_s.coach_member_id
       or (v_s.coach_member_id is null and m.id in (select gc.member_id from public.group_coaches gc where gc.group_id = v_s.group_id))
     )
     and m.role in ('admin', 'coach', 'assistant')
  on conflict (session_id, member_id) where session_id is not null do nothing;
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Tournaments and announcements
-- ---------------------------------------------------------------------
create or replace function private.tournament_fee_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;  -- service role and maintenance
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  end if;
  -- An entry fee turns into charges for families: treasury decides it.
  if new.entry_fee_cents > 0
     and (tg_op = 'INSERT' or new.entry_fee_cents is distinct from old.entry_fee_cents)
     and not private.has_permission(new.club_id, 'treasury.write') then
    raise exception 'only treasury managers can set an entry fee' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger tournaments_fee_guard before insert or update of entry_fee_cents on public.tournaments
  for each row execute function private.tournament_fee_guard();

create or replace function private.announcement_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  new.published_at := now();
  if new.pinned and not private.has_permission(new.club_id, 'comms.send.all') then
    raise exception 'only club-wide senders can pin' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger announcements_guard before insert on public.announcements
  for each row execute function private.announcement_guard();

-- ---------------------------------------------------------------------
-- 6. No self-invitations as family (that would open the treasury)
-- ---------------------------------------------------------------------
create or replace function private.invitation_not_to_self()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role in ('guardian', 'player')
     and exists (select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = lower(new.email))
     and not private.has_permission(new.club_id, 'members.manage') then
    raise exception 'you cannot invite yourself' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger invitations_not_to_self before insert on public.invitations
  for each row execute function private.invitation_not_to_self();

-- ---------------------------------------------------------------------
-- 7. Treasury records
-- ---------------------------------------------------------------------
-- Charges are cancelled (void_charge), never deleted: deleting one
-- would also take its receipts.
revoke delete on public.charges from authenticated;

-- One counter per club that only goes up: a deleted payment leaves a
-- gap (and its record in the audit log), never a repeated number.
create table private.receipt_counters (
  club_id     uuid primary key references public.clubs (id) on delete cascade,
  last_number integer not null
);
revoke all on private.receipt_counters from public, anon, authenticated;
insert into private.receipt_counters (club_id, last_number)
select club_id, max(receipt_number) from public.payments group by club_id;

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
  -- The counter row serialises concurrent payments of the same club.
  insert into private.receipt_counters as rc (club_id, last_number) values (new.club_id, 1)
  on conflict (club_id) do update set last_number = rc.last_number + 1
  returning last_number into new.receipt_number;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Logo path: <club id>/logo-<timestamp>.<png|webp|jpg>, nothing else
-- ---------------------------------------------------------------------
update public.club_branding set logo_path = null
 where logo_path is not null and logo_path !~ ('^' || club_id::text || '/logo-[0-9]{10,16}\.(png|webp|jpg)$');
alter table public.club_branding drop constraint club_branding_logo_in_club_folder;
alter table public.club_branding
  add constraint club_branding_logo_in_club_folder
    check (logo_path is null or logo_path ~ ('^' || club_id::text || '/logo-[0-9]{10,16}\.(png|webp|jpg)$'));

-- ---------------------------------------------------------------------
-- 9. Limits in the database (a backstop for direct API calls; the app
--    has tighter ones with friendly messages)
-- ---------------------------------------------------------------------
create or replace function private.throttle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_max    integer := tg_argv[1]::integer;
  v_window integer := tg_argv[2]::integer;
  v_start  timestamptz;
  v_hits   integer;
begin
  if v_user is null then
    return new;
  end if;
  v_start := to_timestamp(floor(extract(epoch from now()) / v_window) * v_window);
  insert into private.rate_limit_hits as h (bucket, window_start, hits)
  values ('db.' || tg_argv[0] || ':' || v_user::text, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1
  returning hits into v_hits;
  if v_hits > v_max then
    raise exception 'rate limited' using errcode = 'PT429';
  end if;
  return new;
end;
$$;
create trigger invitations_throttle before insert on public.invitations
  for each row execute function private.throttle('invitations', '200', '3600');
create trigger announcements_throttle before insert on public.announcements
  for each row execute function private.throttle('announcements', '60', '3600');
create trigger court_bookings_throttle before insert on public.court_bookings
  for each row execute function private.throttle('bookings', '120', '3600');
create trigger tournament_entries_throttle before insert on public.tournament_entries
  for each row execute function private.throttle('entries', '300', '3600');

-- ---------------------------------------------------------------------
-- 10. Indexes for lookups that had none (found reviewing foreign keys
--     and the queries of each screen). References to people (created_by,
--     recorded_by…) stay unindexed: they are only scanned when an
--     account is deleted, which is rare.
-- ---------------------------------------------------------------------
create index session_rsvps_player_idx        on public.session_rsvps (player_id);
create index tournament_entries_player_idx   on public.tournament_entries (player_id);
create index tournament_entries_partner_idx  on public.tournament_entries (partner_id) where partner_id is not null;
create index tournament_charges_charge_idx   on public.tournament_charges (charge_id);
create index tournament_matches_next_idx     on public.tournament_matches (next_match_id) where next_match_id is not null;
create index training_schedules_group_idx    on public.training_schedules (group_id);
create index training_sessions_coach_idx     on public.training_sessions (coach_member_id) where coach_member_id is not null;
create index charges_fee_plan_idx            on public.charges (fee_plan_id) where fee_plan_id is not null;
create index player_fee_plans_fee_plan_idx   on public.player_fee_plans (fee_plan_id);
create index announcements_author_idx        on public.announcements (author_id);
create index announcement_targets_group_idx  on public.announcement_targets (group_id) where group_id is not null;
create index announcement_targets_player_idx on public.announcement_targets (player_id) where player_id is not null;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
