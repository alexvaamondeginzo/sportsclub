-- =====================================================================
-- 1600 · Phase 9: white-label
--   * a public Storage bucket for club logos, writable only by each
--     club's admins and only inside the club's own folder;
--   * the logo path must belong to the club;
--   * white_label (hide "con SportsClub"): a premium perk the platform
--     switches on per club; clubs cannot change it themselves.
-- Custom domains stay for phase 12.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Bucket: public read (logos appear on the public club page, in the
--    installed app icon and in link previews), small raster images only.
--    SVG is not accepted: it can carry scripts.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-assets', 'club-assets', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The club that owns a path "<club_id>/<file>", if the caller manages it.
create or replace function private.manages_club_asset(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := (storage.foldername(p_name))[1];
begin
  if v_folder is null or v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  if array_length(storage.foldername(p_name), 1) <> 1 then
    return false;  -- no nested folders
  end if;
  return private.has_permission(v_folder::uuid, 'club.manage');
end;
$$;

-- Reading goes through the public URL (no policy needed). These cover
-- uploads, replacements and deletions through the API.
create policy "club-assets: admins read their club's files" on storage.objects
  for select to authenticated
  using (bucket_id = 'club-assets' and private.manages_club_asset(name));
create policy "club-assets: admins upload to their club" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'club-assets' and private.manages_club_asset(name));
create policy "club-assets: admins replace their club's files" on storage.objects
  for update to authenticated
  using (bucket_id = 'club-assets' and private.manages_club_asset(name))
  with check (bucket_id = 'club-assets' and private.manages_club_asset(name));
create policy "club-assets: admins delete their club's files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'club-assets' and private.manages_club_asset(name));

-- ---------------------------------------------------------------------
-- 2. Branding: the logo lives in the club's folder; premium white-label
-- ---------------------------------------------------------------------
update public.club_branding set logo_path = null
 where logo_path is not null and logo_path not like club_id::text || '/%';
alter table public.club_branding
  add constraint club_branding_logo_in_club_folder
    check (logo_path is null or (logo_path like club_id::text || '/%' and logo_path !~ '\.\.' and char_length(logo_path) <= 120));

alter table public.club_branding add column white_label boolean not null default false;
-- Not in the column grants: clubs read it but never write it.

create or replace function public.set_club_white_label(p_club uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  update public.club_branding set white_label = p_enabled where club_id = p_club;
  if not found then
    raise exception 'club not found' using errcode = 'P0002';
  end if;
end;
$$;

-- The club context now also says whether the club is white-label
-- (same function as in 1100, one more key in "branding").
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
               'address', b.address, 'website', b.website, 'white_label', b.white_label)
        from public.club_branding b where b.club_id = club.id
    )
  )
  from club;
$$;

revoke execute on function public.set_club_white_label(uuid, boolean) from public, anon;
grant execute on function public.set_club_white_label(uuid, boolean) to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
