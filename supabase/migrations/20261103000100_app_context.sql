-- =====================================================================
-- 1100 · Read models for the app shell (phase 4)
-- One round trip per screen for the things every page needs: which
-- clubs I belong to, and, inside a club, my roles, permissions,
-- modules and branding. All are SECURITY DEFINER but only ever return
-- data about the caller's own memberships.
-- =====================================================================

-- Am I a platform admin? (for the UI; RLS uses private.is_platform_admin)
create or replace function public.am_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin();
$$;

-- The clubs I belong to, for the club switcher. Suspended clubs are
-- listed too (flagged), so the app can explain why they cannot be opened.
create or replace function public.my_clubs()
returns table (
  club_id       uuid,
  slug          text,
  display_name  text,
  logo_path     text,
  primary_color text,
  club_status   public.club_status,
  roles         text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.slug, coalesce(b.display_name, c.name), b.logo_path, b.primary_color, c.status,
         array_agg(m.role order by r.sort)
    from public.club_members m
    join public.clubs c on c.id = m.club_id
    join public.roles r on r.key = m.role
    left join public.club_branding b on b.club_id = c.id
   where m.user_id = auth.uid()
     and m.status = 'active'
     and c.status <> 'archived'
   group by c.id, c.slug, c.name, b.display_name, b.logo_path, b.primary_color, c.status
   order by coalesce(b.display_name, c.name);
$$;

-- Everything the club shell needs, or NULL when the caller is not an
-- active member of an active club with that slug. The app answers 404
-- in that case, without revealing whether the club exists.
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
  )
  select jsonb_build_object(
    'club_id',  club.id,
    'slug',     club.slug,
    'name',     club.name,
    'status',   club.status,
    'timezone', club.timezone,
    'roles', (
      select coalesce(jsonb_agg(m.role order by r.sort), '[]'::jsonb)
        from public.club_members m join public.roles r on r.key = m.role
       where m.club_id = club.id and m.user_id = auth.uid() and m.status = 'active'
    ),
    'permissions', (
      select coalesce(jsonb_agg(distinct rp.permission_key), '[]'::jsonb)
        from public.club_members m join public.role_permissions rp on rp.role_key = m.role
       where m.club_id = club.id and m.user_id = auth.uid() and m.status = 'active'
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
-- Platform console
-- ---------------------------------------------------------------------

-- Club list with aggregate counts only (no names or personal data of
-- club members, which platform admins are not meant to see).
create or replace function public.platform_clubs()
returns table (
  club_id          uuid,
  slug             text,
  name             text,
  status           public.club_status,
  plan_key         text,
  subscription     public.subscription_status,
  trial_ends_at    timestamptz,
  created_at       timestamptz,
  active_members   bigint,
  admins           bigint,
  players          bigint,
  pending_admin_invites bigint,
  modules          text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  return query
  select c.id, c.slug, c.name, c.status, s.plan_key, s.status, s.trial_ends_at, c.created_at,
         (select count(*) from public.club_members m where m.club_id = c.id and m.status = 'active'),
         (select count(*) from public.club_members m where m.club_id = c.id and m.status = 'active' and m.role = 'admin'),
         (select count(*) from public.players p where p.club_id = c.id and p.status = 'active'),
         (select count(*) from public.invitations i
           where i.club_id = c.id and i.role = 'admin' and i.accepted_at is null
             and i.revoked_at is null and i.expires_at > now()),
         coalesce((select array_agg(cm.module_key order by mo.sort)
                     from public.club_modules cm join public.modules mo on mo.key = cm.module_key
                    where cm.club_id = c.id and cm.enabled), '{}')
    from public.clubs c
    left join public.club_subscriptions s on s.club_id = c.id
   order by c.created_at desc;
end;
$$;

-- Issues a new admin invitation for a club (e.g. the first link was
-- lost). Revokes the previous pending admin invitations for that email.
create or replace function public.platform_invite_admin(p_club uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_token text;
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not exists (select 1 from public.clubs where id = p_club) then
    raise exception 'club not found' using errcode = '22023';
  end if;

  update public.invitations
     set revoked_at = now()
   where club_id = p_club and email = v_email and role = 'admin'
     and accepted_at is null and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (club_id, email, role, token_hash, invited_by)
  values (p_club, v_email, 'admin', encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());

  return v_token;
end;
$$;

-- ---------------------------------------------------------------------
-- Club members screen: members with names, for managers only.
-- ---------------------------------------------------------------------
create or replace function public.club_member_list(p_club uuid)
returns table (
  member_id  uuid,
  user_id    uuid,
  full_name  text,
  email      text,
  role       text,
  status     public.member_status,
  created_at timestamptz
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
  select m.id, m.user_id, pr.full_name, u.email::text, m.role, m.status, m.created_at
    from public.club_members m
    join public.profiles pr on pr.id = m.user_id
    join auth.users u on u.id = m.user_id
    join public.roles r on r.key = m.role
   where m.club_id = p_club
   order by r.sort, pr.full_name;
end;
$$;

grant execute on function public.am_platform_admin()                 to authenticated, service_role;
grant execute on function public.my_clubs()                          to authenticated, service_role;
grant execute on function public.my_club_context(text)               to authenticated, service_role;
grant execute on function public.platform_clubs()                    to authenticated, service_role;
grant execute on function public.platform_invite_admin(uuid, text)   to authenticated, service_role;
grant execute on function public.club_member_list(uuid)              to authenticated, service_role;
revoke execute on function public.am_platform_admin()                from anon, public;
revoke execute on function public.my_clubs()                         from anon, public;
revoke execute on function public.my_club_context(text)              from anon, public;
revoke execute on function public.platform_clubs()                   from anon, public;
revoke execute on function public.platform_invite_admin(uuid, text)  from anon, public;
revoke execute on function public.club_member_list(uuid)             from anon, public;
