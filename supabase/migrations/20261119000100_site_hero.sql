-- =====================================================================
-- Phase W2 (design): a cover photo for each club's website
--   * club_sites.hero_path: a photo in the club's own folder
--     ("<club>/hero-<timestamp>.webp|jpg|png"), shown full-width at the top
--     of the home page. Without one, the site draws a background from the
--     club's colour.
--   * Site managers may upload "hero-" files to the club's folder.
-- =====================================================================

alter table public.club_sites
  add column hero_path text,
  add constraint club_sites_hero_path_check
    check (hero_path is null or hero_path ~ ('^' || club_id::text || '/hero-[0-9]{10,16}\.(png|webp|jpg)$'));

grant update (hero_path) on public.club_sites to authenticated;

create or replace function private.manages_club_asset(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := (storage.foldername(p_name))[1];
  v_file   text := storage.filename(p_name);
begin
  if v_folder is null or v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  if array_length(storage.foldername(p_name), 1) <> 1 then
    return false;  -- no nested folders
  end if;
  return private.has_permission(v_folder::uuid, 'club.manage')
      or (v_file ~ '^(news|sponsor|hero)-[0-9]{10,16}\.(png|webp|jpg)$' and private.has_permission(v_folder::uuid, 'site.manage'));
end;
$$;

revoke execute on function private.manages_club_asset(text) from public, anon;
grant execute on function private.manages_club_asset(text) to authenticated, service_role;
