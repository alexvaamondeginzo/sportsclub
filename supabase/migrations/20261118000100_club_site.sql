-- =====================================================================
-- 2400 · W2: each club's public website
--   * club_sites: published or not, texts, sections and their order,
--     social links, languages;
--   * site_posts: public news, separate from internal announcements so
--     nothing meant for families is published by mistake;
--   * sponsors;
--   * groups.capacity / show_on_site: free places on the website;
--   * trial_requests: "try a free session" from the website, without an
--     account; only the server inserts them (rate limited by IP), and a
--     full group puts the request on the waiting list.
--   Public pages read all this on the server (service role), only for
--   trial or active clubs whose site is published.
-- =====================================================================

insert into public.permissions (key, description, assignable) values
  ('site.manage', 'Web pública: textos, noticias, patrocinadores y solicitudes de prueba', true)
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values ('admin', 'site.manage')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 1. Site settings
-- ---------------------------------------------------------------------
create table public.club_sites (
  club_id        uuid primary key references public.clubs (id) on delete cascade,
  published      boolean not null default false,
  tagline        text check (tagline is null or char_length(tagline) <= 120),
  hero_title     text check (hero_title is null or char_length(hero_title) <= 90),
  hero_subtitle  text check (hero_subtitle is null or char_length(hero_subtitle) <= 240),
  about          text check (about is null or char_length(about) <= 4000),
  about_en       text check (about_en is null or char_length(about_en) <= 4000),
  founded_year   smallint check (founded_year is null or founded_year between 1850 and 2100),
  sections       text[] not null default array['hero', 'stats', 'events', 'news', 'school', 'sponsors', 'contact']
                 check (sections <@ array['hero', 'stats', 'events', 'news', 'school', 'sponsors', 'contact']
                        and cardinality(sections) <= 7),
  instagram      text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  facebook       text check (facebook is null or facebook ~ '^https://(www\.)?facebook\.com/'),
  youtube        text check (youtube is null or youtube ~ '^https://(www\.)?youtube\.com/'),
  tiktok         text check (tiktok is null or tiktok ~ '^[A-Za-z0-9._]{1,30}$'),
  english        boolean not null default true,
  trials_enabled boolean not null default true,
  updated_at     timestamptz not null default now()
);
create trigger club_sites_set_updated_at before update on public.club_sites
  for each row execute function private.set_updated_at();
create trigger club_sites_prevent_club_change before update on public.club_sites
  for each row execute function private.prevent_club_change();
create trigger audit_club_sites after insert or update or delete on public.club_sites
  for each row execute function private.audit('full');

-- Every club has one (also new clubs).
insert into public.club_sites (club_id) select id from public.clubs on conflict do nothing;
create or replace function private.club_site_for_new_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.club_sites (club_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;
create trigger clubs_create_site after insert on public.clubs
  for each row execute function private.club_site_for_new_club();

-- ---------------------------------------------------------------------
-- 2. News
-- ---------------------------------------------------------------------
create table public.site_posts (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  slug         text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 90),
  title        text not null check (char_length(title) between 3 and 140),
  excerpt      text check (excerpt is null or char_length(excerpt) <= 300),
  body         text not null check (char_length(body) between 1 and 20000),
  title_en     text check (title_en is null or char_length(title_en) between 3 and 140),
  body_en      text check (body_en is null or char_length(body_en) <= 20000),
  cover_path   text,
  published_at timestamptz,
  author_id    uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (club_id, id),
  unique (club_id, slug),
  check (cover_path is null or cover_path ~ ('^' || club_id::text || '/news-[0-9]{10,16}\.(png|webp|jpg)$'))
);
create index site_posts_published_idx on public.site_posts (club_id, published_at desc) where published_at is not null;
create trigger site_posts_set_updated_at before update on public.site_posts
  for each row execute function private.set_updated_at();
create trigger site_posts_prevent_club_change before update on public.site_posts
  for each row execute function private.prevent_club_change();
create trigger audit_site_posts after insert or update or delete on public.site_posts
  for each row execute function private.audit('full');

-- ---------------------------------------------------------------------
-- 3. Sponsors
-- ---------------------------------------------------------------------
create type public.sponsor_tier as enum ('main', 'gold', 'partner');
create table public.sponsors (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 80),
  url        text check (url is null or url ~ '^https://[^\s]+$'),
  logo_path  text,
  tier       public.sponsor_tier not null default 'partner',
  sort       smallint not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (club_id, id),
  check (logo_path is null or logo_path ~ ('^' || club_id::text || '/sponsor-[0-9]{10,16}\.(png|webp|jpg)$'))
);
create index sponsors_club_idx on public.sponsors (club_id, sort) where active;
create trigger sponsors_prevent_club_change before update on public.sponsors
  for each row execute function private.prevent_club_change();
create trigger audit_sponsors after insert or update or delete on public.sponsors
  for each row execute function private.audit('full');

-- ---------------------------------------------------------------------
-- 4. Places per group
-- ---------------------------------------------------------------------
alter table public.groups
  add column capacity smallint check (capacity is null or capacity between 1 and 500),
  add column show_on_site boolean not null default true;
grant update (capacity, show_on_site) on public.groups to authenticated;

-- ---------------------------------------------------------------------
-- 5. Trial requests
-- ---------------------------------------------------------------------
create type public.trial_status as enum ('new', 'contacted', 'trial_scheduled', 'joined', 'waitlist', 'declined');
create table public.trial_requests (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  group_id      uuid,
  player_name   text not null check (char_length(player_name) between 2 and 120),
  birth_year    smallint check (birth_year is null or birth_year between 1920 and 2100),
  guardian_name text check (guardian_name is null or char_length(guardian_name) <= 120),
  email         text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone         text check (phone is null or phone ~ '^[0-9 +()-]{6,20}$'),
  message       text check (message is null or char_length(message) <= 1000),
  lang          text not null default 'es' check (lang in ('es', 'en')),
  status        public.trial_status not null default 'new',
  notes         text check (notes is null or char_length(notes) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete set null (group_id)
);
create index trial_requests_club_idx on public.trial_requests (club_id, created_at desc);
create trigger trial_requests_set_updated_at before update on public.trial_requests
  for each row execute function private.set_updated_at();
create trigger trial_requests_prevent_club_change before update on public.trial_requests
  for each row execute function private.prevent_club_change();
create trigger audit_trial_requests after insert or update or delete on public.trial_requests
  for each row execute function private.audit('full');

-- Called only by the server for the public form. p_ip_hash is a hash of
-- the visitor's IP (the address itself is never stored).
create or replace function public.submit_trial_request(
  p_slug text, p_ip_hash text, p_group uuid, p_player_name text, p_birth_year smallint,
  p_guardian_name text, p_email text, p_phone text, p_message text, p_lang text)
returns table (request_id uuid, waitlisted boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club     uuid;
  v_capacity smallint;
  v_enrolled integer;
  v_full     boolean := false;
  v_start    timestamptz := date_trunc('hour', now());
  v_hits     integer;
  v_id       uuid;
begin
  select c.id into v_club
    from public.clubs c join public.club_sites s on s.club_id = c.id
   where c.slug = p_slug and c.status in ('trial', 'active') and s.published and s.trials_enabled;
  if v_club is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_ip_hash !~ '^[0-9a-f]{16,64}$' then
    raise exception 'invalid request' using errcode = '22023';
  end if;

  -- 5 per hour from one address, 100 per hour for one club.
  insert into private.rate_limit_hits as h (bucket, window_start, hits) values ('trial:' || p_ip_hash, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1 returning hits into v_hits;
  if v_hits > 5 then raise exception 'rate limited' using errcode = 'PT429'; end if;
  insert into private.rate_limit_hits as h (bucket, window_start, hits) values ('trialclub:' || v_club::text, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1 returning hits into v_hits;
  if v_hits > 100 then raise exception 'rate limited' using errcode = 'PT429'; end if;

  if p_group is not null then
    select g.capacity into v_capacity from public.groups g
     where g.id = p_group and g.club_id = v_club and g.active and g.show_on_site;
    if not found then
      raise exception 'group not available' using errcode = '22023';
    end if;
    if v_capacity is not null then
      select count(*) into v_enrolled
        from public.group_players gp join public.players p on p.id = gp.player_id and p.status = 'active'
       where gp.group_id = p_group;
      v_full := v_enrolled >= v_capacity;
    end if;
  end if;

  insert into public.trial_requests (club_id, group_id, player_name, birth_year, guardian_name, email, phone, message, lang, status)
  values (v_club, p_group, btrim(p_player_name), p_birth_year, nullif(btrim(p_guardian_name), ''), lower(btrim(p_email)),
          nullif(btrim(p_phone), ''), nullif(btrim(p_message), ''), coalesce(p_lang, 'es'),
          case when v_full then 'waitlist'::public.trial_status else 'new'::public.trial_status end)
  returning id into v_id;
  return query select v_id, v_full;
end;
$$;

-- Requests are personal data of children: closed ones go after a year,
-- any after two.
create or replace function public.cron_cleanup()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
  v_m integer;
begin
  delete from private.rate_limit_hits where window_start < now() - interval '2 days';
  get diagnostics v_n = row_count;
  delete from public.trial_requests
   where (status in ('joined', 'declined') and updated_at < now() - interval '1 year')
      or created_at < now() - interval '2 years';
  get diagnostics v_m = row_count;
  return v_n + v_m;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. RLS and grants (members with site.manage; public pages use the
--    service role on the server)
-- ---------------------------------------------------------------------
alter table public.club_sites enable row level security;
alter table public.site_posts enable row level security;
alter table public.sponsors enable row level security;
alter table public.trial_requests enable row level security;

create policy "club_sites: managers read" on public.club_sites
  for select to authenticated using (private.has_permission(club_id, 'site.manage'));
create policy "club_sites: managers update" on public.club_sites
  for update to authenticated
  using (private.has_permission(club_id, 'site.manage'))
  with check (private.has_permission(club_id, 'site.manage'));
create policy "site_posts: managers" on public.site_posts
  for all to authenticated
  using (private.has_permission(club_id, 'site.manage'))
  with check (private.has_permission(club_id, 'site.manage'));
create policy "sponsors: managers" on public.sponsors
  for all to authenticated
  using (private.has_permission(club_id, 'site.manage'))
  with check (private.has_permission(club_id, 'site.manage'));
create policy "trial_requests: managers read" on public.trial_requests
  for select to authenticated using (private.has_permission(club_id, 'site.manage'));
create policy "trial_requests: managers update" on public.trial_requests
  for update to authenticated
  using (private.has_permission(club_id, 'site.manage'))
  with check (private.has_permission(club_id, 'site.manage'));
create policy "trial_requests: managers delete" on public.trial_requests
  for delete to authenticated using (private.has_permission(club_id, 'site.manage'));

revoke all on public.club_sites, public.site_posts, public.sponsors, public.trial_requests from anon, authenticated;
grant select on public.club_sites, public.site_posts, public.sponsors, public.trial_requests to authenticated;
grant update (published, tagline, hero_title, hero_subtitle, about, about_en, founded_year, sections, instagram, facebook,
              youtube, tiktok, english, trials_enabled) on public.club_sites to authenticated;
grant insert (club_id, slug, title, excerpt, body, title_en, body_en, cover_path, published_at, author_id) on public.site_posts to authenticated;
grant update (slug, title, excerpt, body, title_en, body_en, cover_path, published_at) on public.site_posts to authenticated;
grant delete on public.site_posts to authenticated;
grant insert (club_id, name, url, logo_path, tier, sort, active) on public.sponsors to authenticated;
grant update (name, url, logo_path, tier, sort, active) on public.sponsors to authenticated;
grant delete on public.sponsors to authenticated;
grant update (status, notes) on public.trial_requests to authenticated;
grant delete on public.trial_requests to authenticated;
grant all on public.club_sites, public.site_posts, public.sponsors, public.trial_requests to service_role;

-- The post's author is whoever writes it.
create or replace function private.site_post_author()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.author_id := auth.uid();
  end if;
  return new;
end;
$$;
create trigger site_posts_author before insert on public.site_posts
  for each row execute function private.site_post_author();

-- Site managers may upload news covers and sponsor logos to the club's
-- folder too (club admins already could).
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
      or (v_file ~ '^(news|sponsor)-[0-9]{10,16}\.(png|webp|jpg)$' and private.has_permission(v_folder::uuid, 'site.manage'));
end;
$$;

revoke execute on function public.submit_trial_request(text, text, uuid, text, smallint, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_trial_request(text, text, uuid, text, smallint, text, text, text, text, text) to service_role;
revoke execute on function public.cron_cleanup() from public, anon, authenticated;
grant execute on function public.cron_cleanup() to service_role;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
