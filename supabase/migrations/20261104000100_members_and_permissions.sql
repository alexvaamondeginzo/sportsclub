-- =====================================================================
-- 1200 · Phase 5: members and per-club permissions
--
-- * Each club gets its own copy of the role → permission matrix
--   (club_role_permissions), seeded from the platform defaults.
--   Only staff roles that are marked customisable (coach, assistant)
--   can be edited, and only with permissions marked assignable:
--   club settings, member management and the audit log stay with
--   admins, so nobody can grant themselves more power. Admins always
--   hold every permission, whatever the table says.
-- * Member management goes through RPCs that check the caller, refuse
--   to act on the caller's own membership, and keep the last-admin
--   guard (trigger from 0300) in charge of "never leave a club
--   without an admin".
-- * Memberships are created only by accepting an invitation or by these
--   RPCs: the direct insert policy is dropped.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Which roles and permissions a club may customise
-- ---------------------------------------------------------------------
alter table public.roles       add column customizable boolean not null default false;
alter table public.permissions add column assignable   boolean not null default true;

update public.roles set customizable = true where key in ('coach', 'assistant');
update public.permissions set assignable = false where key in ('club.manage', 'members.manage', 'audit.read');

comment on column public.roles.customizable is 'A club may change the permissions of this role';
comment on column public.permissions.assignable is 'A club may grant this permission to a customisable role';

-- ---------------------------------------------------------------------
-- 2. Per-club matrix
-- ---------------------------------------------------------------------
create table public.club_role_permissions (
  club_id        uuid not null references public.clubs (id) on delete cascade,
  role_key       text not null references public.roles (key),
  permission_key text not null references public.permissions (key),
  created_at     timestamptz not null default now(),
  primary key (club_id, role_key, permission_key)
);

alter table public.club_role_permissions enable row level security;

-- Every member may read what each role can do in their club (no
-- personal data here). Writes only through the RPCs below.
create policy "club_role_permissions: members read" on public.club_role_permissions
  for select to authenticated
  using (private.is_member(club_id));

revoke all on public.club_role_permissions from anon, authenticated;
grant select on public.club_role_permissions to authenticated;
grant all on public.club_role_permissions to service_role;

create trigger club_role_permissions_prevent_club_change
  before update of club_id on public.club_role_permissions
  for each row execute function private.prevent_club_change();

create trigger audit_club_role_permissions
  after insert or update or delete on public.club_role_permissions
  for each row execute function private.audit('full');

-- Copies the platform defaults for one club (all roles, or one role).
create or replace function private.seed_club_permissions(p_club uuid, p_role text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.club_role_permissions (club_id, role_key, permission_key)
  select p_club, rp.role_key, rp.permission_key
    from public.role_permissions rp
   where p_role is null or rp.role_key = p_role
  on conflict do nothing;
$$;

create or replace function private.seed_new_club_permissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.seed_club_permissions(new.id);
  return null;
end;
$$;

create trigger clubs_seed_permissions
  after insert on public.clubs
  for each row execute function private.seed_new_club_permissions();

-- Existing clubs start from the defaults. Not audited as a user action:
-- the audit trigger records it with actor NULL (migration).
select private.seed_club_permissions(id) from public.clubs;

-- ---------------------------------------------------------------------
-- 3. Permission checks read the club's matrix
-- ---------------------------------------------------------------------
create or replace function private.has_permission(p_club uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.club_members m
      join public.clubs c on c.id = m.club_id
     where m.club_id = p_club
       and m.user_id = auth.uid()
       and m.status = 'active'
       and c.status in ('trial', 'active')
       and (
         m.role = 'admin'
         or exists (select 1 from public.club_role_permissions crp
                     where crp.club_id = m.club_id and crp.role_key = m.role
                       and crp.permission_key = p_permission)
       )
  );
$$;

-- The app shell reads the same source.
create or replace function public.my_club_context(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with club as (
    select c.* from public.clubs c
     where c.slug = p_slug
       and c.status in ('trial', 'active')
       and exists (select 1 from public.club_members m
                    where m.club_id = c.id and m.user_id = auth.uid() and m.status = 'active')
  ),
  mine as (
    select m.role from public.club_members m, club
     where m.club_id = club.id and m.user_id = auth.uid() and m.status = 'active'
  )
  select jsonb_build_object(
    'club_id',  club.id,
    'slug',     club.slug,
    'name',     club.name,
    'status',   club.status,
    'timezone', club.timezone,
    'roles', (
      select coalesce(jsonb_agg(mine.role order by r.sort), '[]'::jsonb)
        from mine join public.roles r on r.key = mine.role
    ),
    'permissions', (
      select coalesce(jsonb_agg(distinct p.key), '[]'::jsonb)
        from public.permissions p
       where exists (select 1 from mine where mine.role = 'admin')
          or exists (select 1 from mine join public.club_role_permissions crp
                       on crp.club_id = club.id and crp.role_key = mine.role and crp.permission_key = p.key)
    ),
    'modules', (
      select coalesce(jsonb_agg(cm.module_key order by mo.sort), '[]'::jsonb)
        from public.club_modules cm join public.modules mo on mo.key = cm.module_key
       where cm.club_id = club.id and cm.enabled and mo.is_available
         and (cm.valid_until is null or cm.valid_until > now())
    ),
    'branding', (
      select jsonb_build_object(
               'display_name', b.display_name, 'logo_path', b.logo_path, 'cover_path', b.cover_path,
               'primary_color', b.primary_color, 'secondary_color', b.secondary_color,
               'contact_email', b.contact_email, 'contact_phone', b.contact_phone,
               'address', b.address, 'website', b.website)
        from public.club_branding b where b.club_id = club.id
    )
  )
  from club;
$$;

-- ---------------------------------------------------------------------
-- 4. Editing the matrix
-- ---------------------------------------------------------------------
create or replace function public.set_role_permission(p_club uuid, p_role text, p_permission text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'members.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not exists (select 1 from public.roles where key = p_role and customizable) then
    raise exception 'this role cannot be customised' using errcode = '22023';
  end if;
  if not exists (select 1 from public.permissions where key = p_permission and assignable) then
    raise exception 'this permission is reserved for admins' using errcode = '22023';
  end if;

  if p_enabled then
    insert into public.club_role_permissions (club_id, role_key, permission_key)
    values (p_club, p_role, p_permission)
    on conflict do nothing;
  else
    delete from public.club_role_permissions
     where club_id = p_club and role_key = p_role and permission_key = p_permission;
  end if;
end;
$$;

create or replace function public.reset_role_permissions(p_club uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'members.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not exists (select 1 from public.roles where key = p_role and customizable) then
    raise exception 'this role cannot be customised' using errcode = '22023';
  end if;
  delete from public.club_role_permissions where club_id = p_club and role_key = p_role;
  perform private.seed_club_permissions(p_club, p_role);
end;
$$;

-- The matrix as the settings screen shows it: every role × permission,
-- whether it is on in this club, whether it is the default, and whether
-- the club may change it.
create or replace function public.club_permission_matrix(p_club uuid)
returns table (
  role_key       text,
  permission_key text,
  enabled        boolean,
  is_default     boolean,
  editable       boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_club) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select r.key, p.key,
         r.key = 'admin' or exists (select 1 from public.club_role_permissions crp
                                     where crp.club_id = p_club and crp.role_key = r.key and crp.permission_key = p.key),
         r.key = 'admin' or exists (select 1 from public.role_permissions rp
                                     where rp.role_key = r.key and rp.permission_key = p.key),
         r.customizable and p.assignable
    from public.roles r cross join public.permissions p
   where r.is_staff
   order by r.sort, p.key;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Members
-- ---------------------------------------------------------------------

-- Memberships come from invitations (accept_invitation) or the RPCs
-- below; nobody inserts rows directly.
drop policy "club_members: managers insert" on public.club_members;
revoke insert on public.club_members from authenticated;

create or replace function private.require_manager_of_other(p_club uuid, p_user uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'members.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'you cannot change your own membership' using errcode = '42501';
  end if;
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = p_user) then
    raise exception 'not a member of this club' using errcode = '22023';
  end if;
end;
$$;

-- Sets a member's staff roles (admin, coach, assistant). Guardian and
-- player roles come from player records (phase 6) and are left as they
-- are. A new role takes the member's current status.
create or replace function public.set_member_roles(p_club uuid, p_user uuid, p_roles text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roles  text[] := array(select distinct x from unnest(coalesce(p_roles, '{}')) as x);
  v_status public.member_status;
begin
  perform private.require_manager_of_other(p_club, p_user);

  if exists (select 1 from unnest(v_roles) as x
              where x not in (select key from public.roles where is_staff)) then
    raise exception 'only staff roles can be set here' using errcode = '22023';
  end if;
  if cardinality(v_roles) = 0
     and not exists (select 1 from public.club_members m join public.roles r on r.key = m.role
                      where m.club_id = p_club and m.user_id = p_user and not r.is_staff) then
    raise exception 'a member needs at least one role; remove them instead' using errcode = '22023';
  end if;

  select case when bool_or(status = 'active') then 'active' else 'suspended' end::public.member_status
    into v_status
    from public.club_members where club_id = p_club and user_id = p_user;

  -- Add first, then remove: the last-admin guard sees the final state.
  insert into public.club_members (club_id, user_id, role, status)
  select p_club, p_user, x, v_status from unnest(v_roles) as x
  on conflict (club_id, user_id, role) do nothing;

  delete from public.club_members m
   using public.roles r
   where r.key = m.role and r.is_staff
     and m.club_id = p_club and m.user_id = p_user
     and m.role <> all (v_roles);
end;
$$;

-- Suspends or reactivates every role of a member at once.
create or replace function public.set_member_status(p_club uuid, p_user uuid, p_status public.member_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_manager_of_other(p_club, p_user);
  update public.club_members set status = p_status
   where club_id = p_club and user_id = p_user and status <> p_status;
end;
$$;

-- Removes a member from the club (all roles). The audit log keeps the record.
create or replace function public.remove_member(p_club uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_manager_of_other(p_club, p_user);
  delete from public.club_members where club_id = p_club and user_id = p_user;
end;
$$;

-- Leaves a club. The last active admin cannot leave (trigger).
create or replace function public.leave_club(p_club uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = auth.uid()) then
    raise exception 'not a member of this club' using errcode = '22023';
  end if;
  delete from public.club_members where club_id = p_club and user_id = auth.uid();
end;
$$;

-- One member, all roles, for the member screen (managers only).
create or replace function public.club_member_detail(p_club uuid, p_user uuid)
returns table (
  user_id    uuid,
  full_name  text,
  email      text,
  roles      text[],
  status     public.member_status,
  joined_at  timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'members.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select m.user_id, p.full_name, u.email::text,
         array_agg(m.role order by r.sort),
         case when bool_or(m.status = 'active') then 'active' else 'suspended' end::public.member_status,
         min(m.created_at),
         u.last_sign_in_at
    from public.club_members m
    join public.roles r on r.key = m.role
    join public.profiles p on p.id = m.user_id
    join auth.users u on u.id = m.user_id
   where m.club_id = p_club and m.user_id = p_user
   group by m.user_id, p.full_name, u.email, u.last_sign_in_at;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Invitations: a fresh link for a pending invitation
-- ---------------------------------------------------------------------
create or replace function public.regenerate_invitation(p_invitation uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv   public.invitations;
  v_token text;
begin
  select * into v_inv from public.invitations where id = p_invitation;
  if not found or not private.has_permission(v_inv.club_id, 'members.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'this invitation has already been used' using errcode = '22023';
  end if;

  update public.invitations set revoked_at = now() where id = v_inv.id and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (club_id, email, role, player_ids, token_hash, invited_by)
  values (v_inv.club_id, v_inv.email, v_inv.role, v_inv.player_ids,
          encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());
  return v_token;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Activity log for admins (audit.read), with names resolved.
--    Only membership, invitation, permission and club-settings events.
-- ---------------------------------------------------------------------
create or replace function public.club_activity(p_club uuid, p_before bigint default null, p_limit integer default 50)
returns table (
  id            bigint,
  occurred_at   timestamptz,
  actor_name    text,
  actor_email   text,
  action        text,
  table_name    text,
  changed_fields text[],
  subject_name  text,
  subject_email text,
  role_key      text,
  old_value     text,
  new_value     text,
  permission_key text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'audit.read') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select a.id, a.occurred_at,
         ap.full_name, au.email::text,
         a.action, a.table_name, a.changed_fields,
         coalesce(sp.full_name, ''),
         coalesce(su.email::text, i.email),
         coalesce(a.new_data ->> 'role', a.old_data ->> 'role', i.role,
                  a.new_data ->> 'role_key', a.old_data ->> 'role_key'),
         case when a.table_name = 'club_members' then a.old_data ->> 'status' end,
         case when a.table_name = 'club_members' then a.new_data ->> 'status' end,
         coalesce(a.new_data ->> 'permission_key', a.old_data ->> 'permission_key')
    from public.audit_log a
    left join public.profiles ap on ap.id = a.actor_id
    left join auth.users au on au.id = a.actor_id
    left join public.profiles sp on a.table_name = 'club_members'
         and sp.id = coalesce(a.new_data ->> 'user_id', a.old_data ->> 'user_id')::uuid
    left join auth.users su on su.id = sp.id
    left join public.invitations i on a.table_name = 'invitations' and i.id::text = a.record_id
   where a.club_id = p_club
     and a.table_name in ('club_members', 'invitations', 'club_role_permissions', 'club_branding', 'club_modules', 'clubs')
     and a.actor_id is not null
     and (p_before is null or a.id < p_before)
   order by a.id desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Grants (no automatic exposure assumed; anon gets nothing)
-- ---------------------------------------------------------------------
revoke execute on function public.set_role_permission(uuid, text, text, boolean) from public, anon;
revoke execute on function public.reset_role_permissions(uuid, text)             from public, anon;
revoke execute on function public.club_permission_matrix(uuid)                   from public, anon;
revoke execute on function public.set_member_roles(uuid, uuid, text[])           from public, anon;
revoke execute on function public.set_member_status(uuid, uuid, public.member_status) from public, anon;
revoke execute on function public.remove_member(uuid, uuid)                      from public, anon;
revoke execute on function public.leave_club(uuid)                               from public, anon;
revoke execute on function public.club_member_detail(uuid, uuid)                 from public, anon;
revoke execute on function public.regenerate_invitation(uuid)                    from public, anon;
revoke execute on function public.club_activity(uuid, bigint, integer)           from public, anon;
revoke execute on function public.my_club_context(text)                          from public, anon;

grant execute on function public.set_role_permission(uuid, text, text, boolean) to authenticated, service_role;
grant execute on function public.reset_role_permissions(uuid, text)             to authenticated, service_role;
grant execute on function public.club_permission_matrix(uuid)                   to authenticated, service_role;
grant execute on function public.set_member_roles(uuid, uuid, text[])           to authenticated, service_role;
grant execute on function public.set_member_status(uuid, uuid, public.member_status) to authenticated, service_role;
grant execute on function public.remove_member(uuid, uuid)                      to authenticated, service_role;
grant execute on function public.leave_club(uuid)                               to authenticated, service_role;
grant execute on function public.club_member_detail(uuid, uuid)                 to authenticated, service_role;
grant execute on function public.regenerate_invitation(uuid)                    to authenticated, service_role;
grant execute on function public.club_activity(uuid, bigint, integer)           to authenticated, service_role;
grant execute on function public.my_club_context(text)                          to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
