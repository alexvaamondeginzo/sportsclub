-- =====================================================================
-- Fotos y vídeos del equipo (módulo "photos").
--
--   * photo_albums: álbumes de un equipo (grupo) o de todo el club
--     (group_id null): «Partido contra el Lugo», «Torneo de Navidad»…
--   * album_items: fotos (en el bucket privado «club-photos», la app las
--     reduce en el móvil y las firma en el servidor) y vídeos como enlace
--     (YouTube, Drive…), nunca subidos.
--   * photo_tags: jugadores que salen en una foto. Solo se puede etiquetar
--     a quien tiene en vigor el consentimiento de imagen («image_rights»).
--     Si la familia lo retira, las fotos donde sale se ocultan solas.
--   * photo_removal_requests: la familia pide que se retire una foto de su
--     hijo; la foto se oculta en el momento y el club decide.
--
--   Ven un álbum de equipo quienes ven ese grupo (dirección, sus
--   entrenadores y las familias de sus jugadores); uno del club, todos los
--   miembros. Nada es público. Las fotos ocultas solo las ve quien
--   gestiona el álbum.
--
--   Gestionan los álbumes quienes tienen «photos.manage» (administración y
--   entrenadores por defecto): la dirección todos; un entrenador, los de
--   sus grupos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Módulo, permiso y bucket
-- ---------------------------------------------------------------------
insert into public.modules (key, name, description, is_available, sort) values
  ('photos', 'Fotos y vídeos', 'Álbumes de fotos y vídeos de cada equipo, con el consentimiento de imagen', true, 68)
on conflict (key) do update set name = excluded.name, description = excluded.description, is_available = true;
insert into public.plan_modules (plan_key, module_key) values ('base', 'photos') on conflict do nothing;
insert into public.club_modules (club_id, module_key, enabled, source)
select s.club_id, 'photos', true, 'plan' from public.club_subscriptions s where s.plan_key = 'base'
on conflict (club_id, module_key) do nothing;

insert into public.permissions (key, description, assignable) values
  ('photos.manage', 'Crear álbumes, subir fotos y vídeos y etiquetar jugadores', true)
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values
  ('admin', 'photos.manage'), ('coach', 'photos.manage')
on conflict do nothing;
insert into public.club_role_permissions (club_id, role_key, permission_key)
select c.id, r.role_key, 'photos.manage' from public.clubs c cross join (values ('admin'), ('coach')) as r (role_key)
on conflict do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-photos', 'club-photos', false, 2097152, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------
create table public.photo_albums (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  group_id    uuid,
  title       text not null check (char_length(btrim(title)) between 1 and 100),
  description text check (description is null or char_length(description) <= 500),
  taken_on    date not null default current_date,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete cascade,
  unique (club_id, id)
);
create index photo_albums_club_idx on public.photo_albums (club_id, taken_on desc);
create index photo_albums_group_idx on public.photo_albums (group_id);

create table public.album_items (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null,
  album_id      uuid not null,
  kind          text not null check (kind in ('photo', 'video')),
  -- Fotos: <club>/<álbum>/<id>.webp y su miniatura <club>/<álbum>/<id>-t.webp.
  path          text check (path is null or path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
  width         integer check (width is null or width between 1 and 4000),
  height        integer check (height is null or height between 1 and 4000),
  -- Vídeos: un enlace https.
  url           text check (url is null or (url ~ '^https://[^\s/]+\.[^\s/]+(/\S*)?$' and char_length(url) <= 500)),
  caption       text check (caption is null or char_length(caption) <= 200),
  hidden        boolean not null default false,
  hidden_reason text check (hidden_reason is null or hidden_reason in ('consent', 'request')),
  uploaded_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  foreign key (club_id, album_id) references public.photo_albums (club_id, id) on delete cascade,
  unique (club_id, id),
  check ((kind = 'photo' and path is not null and url is null) or (kind = 'video' and url is not null and path is null)),
  check (hidden = (hidden_reason is not null))
);
create index album_items_album_idx on public.album_items (album_id, created_at);

create table public.photo_tags (
  club_id   uuid not null,
  item_id   uuid not null,
  player_id uuid not null,
  tagged_by uuid references public.profiles (id) on delete set null,
  primary key (item_id, player_id),
  foreign key (club_id, item_id) references public.album_items (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create index photo_tags_player_idx on public.photo_tags (player_id);

create table public.photo_removal_requests (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null,
  item_id      uuid not null,
  player_id    uuid not null,
  reason       text check (reason is null or char_length(reason) <= 300),
  requested_by uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  resolution   text check (resolution is null or resolution in ('removed', 'kept')),
  foreign key (club_id, item_id) references public.album_items (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  check ((resolved_at is null) = (resolution is null))
);
create unique index photo_removal_requests_open_idx on public.photo_removal_requests (item_id, player_id) where resolved_at is null;
create index photo_removal_requests_club_idx on public.photo_removal_requests (club_id) where resolved_at is null;

create trigger photo_albums_prevent_club_change before update of club_id on public.photo_albums
  for each row execute function private.prevent_club_change();
create trigger album_items_prevent_club_change before update of club_id on public.album_items
  for each row execute function private.prevent_club_change();
create trigger photo_tags_prevent_club_change before update of club_id on public.photo_tags
  for each row execute function private.prevent_club_change();
create trigger photo_removal_requests_prevent_club_change before update of club_id on public.photo_removal_requests
  for each row execute function private.prevent_club_change();

create trigger audit_photo_removal_requests after insert or update or delete on public.photo_removal_requests
  for each row execute function private.audit('full');

-- ---------------------------------------------------------------------
-- 3. Quién ve y quién gestiona
-- ---------------------------------------------------------------------
-- Manage an album of this group (null = a club album): the board any; a coach, their groups'.
create or replace function private.can_manage_album(p_club uuid, p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_module(p_club, 'photos')
     and private.has_permission(p_club, 'photos.manage')
     and (private.has_permission(p_club, 'club.manage')
          or (p_group is not null and private.coaches_group(p_club, p_group)));
$$;

create or replace function private.can_see_album(p_club uuid, p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_module(p_club, 'photos')
     and (case when p_group is null then private.is_member(p_club) else private.can_see_group(p_club, p_group) end
          or private.can_manage_album(p_club, p_group));
$$;

create or replace function private.album_group(p_album uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.group_id from public.photo_albums a where a.id = p_album;
$$;

alter table public.photo_albums enable row level security;
alter table public.album_items enable row level security;
alter table public.photo_tags enable row level security;
alter table public.photo_removal_requests enable row level security;

create policy "photo_albums: who can see them" on public.photo_albums
  for select to authenticated using (private.can_see_album(club_id, group_id));
create policy "album_items: visible ones, hidden ones to managers" on public.album_items
  for select to authenticated
  using (case when hidden then private.can_manage_album(club_id, private.album_group(album_id))
              else private.can_see_album(club_id, private.album_group(album_id)) end);
create policy "photo_tags: with their photo" on public.photo_tags
  for select to authenticated
  using (exists (select 1 from public.album_items i where i.id = item_id));
create policy "photo_removal_requests: managers and the family" on public.photo_removal_requests
  for select to authenticated
  using (private.is_family_of(player_id)
         or exists (select 1 from public.album_items i
                     where i.id = item_id and private.can_manage_album(i.club_id, private.album_group(i.album_id))));

revoke all on public.photo_albums, public.album_items, public.photo_tags, public.photo_removal_requests from public, anon, authenticated;
grant select on public.photo_albums, public.album_items, public.photo_tags, public.photo_removal_requests to authenticated;
grant all on public.photo_albums, public.album_items, public.photo_tags, public.photo_removal_requests to service_role;

-- ---------------------------------------------------------------------
-- 4. Consentimiento de imagen
-- ---------------------------------------------------------------------
create or replace function private.has_image_consent(p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.consents c
                  where c.player_id = p_player and c.kind = 'image_rights' and c.revoked_at is null);
$$;

-- No tag without the image consent.
create or replace function private.photo_tag_needs_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_image_consent(new.player_id) then
    raise exception 'this player has no image consent' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger photo_tags_need_consent before insert or update on public.photo_tags
  for each row execute function private.photo_tag_needs_consent();

-- Withdrawing it hides every photo where the player is tagged.
create or replace function private.image_consent_revoked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'image_rights' and new.revoked_at is not null and old.revoked_at is null
     and not private.has_image_consent(new.player_id) then
    update public.album_items i set hidden = true, hidden_reason = 'consent'
     where not i.hidden and exists (select 1 from public.photo_tags t where t.item_id = i.id and t.player_id = new.player_id);
  end if;
  return new;
end;
$$;
create trigger consents_image_revoked after update of revoked_at on public.consents
  for each row execute function private.image_consent_revoked();

-- ---------------------------------------------------------------------
-- 5. Funciones
-- ---------------------------------------------------------------------
create or replace function public.create_album(p_club uuid, p_title text, p_group uuid default null, p_taken_on date default null, p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.can_manage_album(p_club, p_group) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.photo_albums (club_id, group_id, title, description, taken_on, created_by)
  values (p_club, p_group, btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''), coalesce(p_taken_on, current_date), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.update_album(p_album uuid, p_title text, p_taken_on date, p_description text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_album public.photo_albums;
begin
  select * into v_album from public.photo_albums a where a.id = p_album;
  if v_album.id is null or not private.can_manage_album(v_album.club_id, v_album.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.photo_albums
     set title = btrim(p_title), taken_on = p_taken_on, description = nullif(btrim(coalesce(p_description, '')), '')
   where id = p_album;
end;
$$;

-- Deleting an album returns the paths of its photos, for the app to remove the files.
create or replace function public.delete_album(p_album uuid)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_album public.photo_albums;
begin
  select * into v_album from public.photo_albums a where a.id = p_album;
  if v_album.id is null or not private.can_manage_album(v_album.club_id, v_album.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query select i.path from public.album_items i where i.album_id = p_album and i.path is not null;
  delete from public.photo_albums where id = p_album;
end;
$$;

-- A photo row; the app then uploads the file to the returned path (and removes the row if that fails).
create or replace function public.add_album_photo(p_album uuid, p_width integer, p_height integer, p_caption text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_album public.photo_albums;
  v_id    uuid := gen_random_uuid();
  v_path  text;
begin
  select * into v_album from public.photo_albums a where a.id = p_album;
  if v_album.id is null or not private.can_manage_album(v_album.club_id, v_album.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.album_items i where i.album_id = p_album) >= 500 then
    raise exception 'this album is full' using errcode = '22023';
  end if;
  v_path := v_album.club_id || '/' || v_album.id || '/' || v_id || '.webp';
  insert into public.album_items (id, club_id, album_id, kind, path, width, height, caption, uploaded_by)
  values (v_id, v_album.club_id, v_album.id, 'photo', v_path, p_width, p_height, nullif(btrim(coalesce(p_caption, '')), ''), auth.uid());
  return v_path;
end;
$$;

create or replace function public.add_album_video(p_album uuid, p_url text, p_caption text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_album public.photo_albums;
  v_id    uuid;
begin
  select * into v_album from public.photo_albums a where a.id = p_album;
  if v_album.id is null or not private.can_manage_album(v_album.club_id, v_album.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.album_items (club_id, album_id, kind, url, caption, uploaded_by)
  values (v_album.club_id, v_album.id, 'video', btrim(p_url), nullif(btrim(coalesce(p_caption, '')), ''), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- Returns the photo's path (null for a video), for the app to remove the files.
create or replace function public.delete_album_item(p_item uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.album_items;
begin
  select * into v_item from public.album_items i where i.id = p_item;
  if v_item.id is null or not private.can_manage_album(v_item.club_id, private.album_group(v_item.album_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.photo_removal_requests set resolved_at = now(), resolution = 'removed'
   where item_id = p_item and resolved_at is null;
  delete from public.album_items where id = p_item;
  return v_item.path;
end;
$$;

-- Who is in a photo: replaces its tags. Only players of the album's group (any player of the club in a club album).
create or replace function public.set_photo_tags(p_item uuid, p_players uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item  public.album_items;
  v_group uuid;
begin
  select * into v_item from public.album_items i where i.id = p_item;
  v_group := private.album_group(v_item.album_id);
  if v_item.id is null or v_item.kind <> 'photo' or not private.can_manage_album(v_item.club_id, v_group) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(coalesce(p_players, '{}')) as x (id)
              where not exists (select 1 from public.players pl
                                 where pl.id = x.id and pl.club_id = v_item.club_id
                                   and (v_group is null or exists (select 1 from public.group_players gp where gp.group_id = v_group and gp.player_id = pl.id)))) then
    raise exception 'player not in this team' using errcode = '22023';
  end if;
  delete from public.photo_tags where item_id = p_item and not (player_id = any (coalesce(p_players, '{}')));
  insert into public.photo_tags (club_id, item_id, player_id, tagged_by)
  select v_item.club_id, p_item, x.id, auth.uid() from unnest(coalesce(p_players, '{}')) as x (id)
  on conflict do nothing;
end;
$$;

-- The family asks to take down a photo of their child: it is hidden at once and the club decides.
create or replace function public.request_photo_removal(p_item uuid, p_player uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.album_items;
begin
  select * into v_item from public.album_items i where i.id = p_item;
  if v_item.id is null or not private.is_family_of(p_player, true)
     or not private.can_see_album(v_item.club_id, private.album_group(v_item.album_id))
     or not exists (select 1 from public.players pl where pl.id = p_player and pl.club_id = v_item.club_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.photo_removal_requests (club_id, item_id, player_id, reason, requested_by)
  values (v_item.club_id, p_item, p_player, nullif(btrim(coalesce(p_reason, '')), ''), auth.uid())
  on conflict (item_id, player_id) where resolved_at is null do nothing;
  update public.album_items set hidden = true, hidden_reason = coalesce(hidden_reason, 'request') where id = p_item;
end;
$$;

-- The club keeps a photo after reviewing it (a request, or a hidden one): it is shown again,
-- without the tags of players who no longer have the image consent.
create or replace function public.restore_album_item(p_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.album_items;
begin
  select * into v_item from public.album_items i where i.id = p_item;
  if v_item.id is null or not private.can_manage_album(v_item.club_id, private.album_group(v_item.album_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.photo_tags t where t.item_id = p_item and not private.has_image_consent(t.player_id);
  update public.photo_removal_requests set resolved_at = now(), resolution = 'kept'
   where item_id = p_item and resolved_at is null;
  update public.album_items set hidden = false, hidden_reason = null where id = p_item;
end;
$$;

-- Albums with their counts and cover (the first visible photo), for the gallery.
create or replace function public.club_albums(p_club uuid)
returns table (id uuid, group_id uuid, group_name text, title text, taken_on date, photos bigint, videos bigint, hidden bigint, cover_path text, can_manage boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.group_id, g.name, a.title, a.taken_on,
         count(i.id) filter (where i.kind = 'photo' and not i.hidden),
         count(i.id) filter (where i.kind = 'video' and not i.hidden),
         case when private.can_manage_album(a.club_id, a.group_id) then count(i.id) filter (where i.hidden) else 0 end,
         (select i2.path from public.album_items i2 where i2.album_id = a.id and i2.kind = 'photo' and not i2.hidden order by i2.created_at limit 1),
         private.can_manage_album(a.club_id, a.group_id)
    from public.photo_albums a
    left join public.groups g on g.id = a.group_id
    left join public.album_items i on i.album_id = a.id
   where a.club_id = p_club and private.can_see_album(a.club_id, a.group_id)
   group by a.id, g.name
   order by a.taken_on desc, a.created_at desc;
$$;

-- Open removal requests the caller can act on.
create or replace function public.photo_removal_queue(p_club uuid)
returns table (request_id uuid, item_id uuid, album_id uuid, album_title text, player_id uuid, player_name text, reason text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.item_id, a.id, a.title, r.player_id, pl.first_name || ' ' || pl.last_name, r.reason, r.created_at
    from public.photo_removal_requests r
    join public.album_items i on i.id = r.item_id
    join public.photo_albums a on a.id = i.album_id
    join public.players pl on pl.id = r.player_id
   where r.club_id = p_club and r.resolved_at is null
     and private.can_manage_album(a.club_id, a.group_id)
   order by r.created_at;
$$;


-- Who can be tagged in an album (its team; the whole club in a club album), with their image consent.
create or replace function public.album_players(p_album uuid)
returns table (player_id uuid, first_name text, last_name text, has_consent boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_album public.photo_albums;
begin
  select * into v_album from public.photo_albums a where a.id = p_album;
  if v_album.id is null or not private.can_manage_album(v_album.club_id, v_album.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select pl.id, pl.first_name, pl.last_name, private.has_image_consent(pl.id)
      from public.players pl
     where pl.club_id = v_album.club_id and pl.status <> 'left'
       and (v_album.group_id is null
            or exists (select 1 from public.group_players gp where gp.group_id = v_album.group_id and gp.player_id = pl.id))
     order by pl.first_name, pl.last_name;
end;
$$;

revoke all on function public.create_album(uuid, text, uuid, date, text), public.update_album(uuid, text, date, text),
  public.delete_album(uuid), public.add_album_photo(uuid, integer, integer, text), public.add_album_video(uuid, text, text),
  public.delete_album_item(uuid), public.set_photo_tags(uuid, uuid[]), public.request_photo_removal(uuid, uuid, text),
  public.restore_album_item(uuid), public.club_albums(uuid), public.photo_removal_queue(uuid), public.album_players(uuid) from public, anon;
grant execute on function public.create_album(uuid, text, uuid, date, text), public.update_album(uuid, text, date, text),
  public.delete_album(uuid), public.add_album_photo(uuid, integer, integer, text), public.add_album_video(uuid, text, text),
  public.delete_album_item(uuid), public.set_photo_tags(uuid, uuid[]), public.request_photo_removal(uuid, uuid, text),
  public.restore_album_item(uuid), public.club_albums(uuid), public.photo_removal_queue(uuid), public.album_players(uuid) to authenticated;

-- Files in club-photos without their photo (a failed upload, a deleted album whose files were not
-- removed): the nightly job removes them through the Storage API. Thumbnails end in "-t.webp".
create or replace function public.orphan_club_photos(p_limit integer default 500)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
    from storage.objects o
   where o.bucket_id = 'club-photos'
     and o.created_at < now() - interval '1 day'
     and not exists (select 1 from public.album_items i where i.path = regexp_replace(o.name, '-t\.webp$', '.webp'))
   order by o.created_at
   limit least(greatest(p_limit, 1), 1000);
$$;
revoke execute on function public.orphan_club_photos(integer) from public, anon, authenticated;
grant execute on function public.orphan_club_photos(integer) to service_role;
