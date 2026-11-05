-- =====================================================================
-- 2000 · Phase 11: abuse limits and data-protection rights
--   * rate limits per person and action (counters in the private schema,
--     which the API does not expose);
--   * "download my data" (GDPR art. 15/20) as JSON;
--   * "delete my account" (art. 17): blocks while the person is the only
--     admin of a club or of the platform, then removes personal rows;
--     the club's own records (players, payments, attendance) stay with
--     the club, without links to the person.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Rate limits
-- ---------------------------------------------------------------------
create table private.rate_limit_hits (
  bucket       text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (bucket, window_start)
);
revoke all on private.rate_limit_hits from public, anon, authenticated;

-- True when the caller may do `p_action` once more in the current window
-- (and counts it); false once over `p_max`. Fixed windows of p_window s.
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
                            'export_my_data', 'delete_account', 'password_check'])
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

-- Daily housekeeping (service_role): old counters.
create or replace function public.cron_cleanup()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  delete from private.rate_limit_hits where window_start < now() - interval '2 days';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Download my data
-- ---------------------------------------------------------------------
-- Everything about the caller, and about the players they are the
-- guardian of (or who are them): profile, memberships, players with
-- consents, attendance, charges and payments, bookings, tournament
-- entries and notices read.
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
                                         from public.announcements a where a.author_id = v_user), '[]')
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Delete my account (step 1, in the database; step 2 removes the
--    login with the Auth admin API, which cascades to the profile)
-- ---------------------------------------------------------------------
-- Why the account cannot be deleted yet, if anything: being the only
-- active admin of a club, or the only platform admin.
create or replace function public.account_deletion_blockers()
returns table (kind text, club_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select 'sole_admin', b.display_name
    from public.club_members cm
    join public.club_branding b on b.club_id = cm.club_id
    join public.clubs c on c.id = cm.club_id and c.status <> 'archived'
   where cm.user_id = auth.uid() and cm.role = 'admin' and cm.status = 'active'
     and not exists (select 1 from public.club_members o
                      where o.club_id = cm.club_id and o.role = 'admin' and o.status = 'active' and o.user_id <> cm.user_id)
  union all
  select 'sole_platform_admin', null
   where exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid())
     and not exists (select 1 from public.platform_admins pa where pa.user_id <> auth.uid());
$$;

create or replace function public.prepare_account_deletion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_email text;
begin
  if v_user is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if exists (select 1 from public.account_deletion_blockers()) then
    raise exception 'the account is the only admin' using errcode = '22023';
  end if;
  select u.email into v_email from auth.users u where u.id = v_user;
  -- Invitations addressed to this person: their e-mail goes too.
  delete from public.invitations i where lower(i.email) = lower(v_email);
  -- Future bookings are cancelled so the courts are free again.
  update public.court_bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = null
   where booked_by = v_user and status = 'confirmed' and starts_at > now();
  -- Memberships, guardian links, reads and RSVPs answered go with the
  -- profile (on delete cascade / set null) when the login is removed.
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.rate_limit(text, integer, integer) from public, anon;
revoke execute on function public.cron_cleanup() from public, anon, authenticated;
revoke execute on function public.export_my_data() from public, anon;
revoke execute on function public.account_deletion_blockers() from public, anon;
revoke execute on function public.prepare_account_deletion() from public, anon;
grant execute on function public.rate_limit(text, integer, integer) to authenticated, service_role;
grant execute on function public.cron_cleanup() to service_role;
grant execute on function public.export_my_data() to authenticated, service_role;
grant execute on function public.account_deletion_blockers() to authenticated, service_role;
grant execute on function public.prepare_account_deletion() to authenticated, service_role;
