-- =====================================================================
-- GNZ for VIP Clubs: clubs that want their own made-to-measure website
--
-- The public home has a second half for clubs that want to stand out:
-- they leave a few details (club, sport, town, contact name, e-mail and
-- WhatsApp) and the GNZ team gets them by e-mail, with a button to write
-- to them on WhatsApp. The details are also kept here, so nothing is lost
-- if the e-mail fails, and the platform console can follow them up.
--
-- Nobody inserts directly: the server calls submit_vip_lead() with the
-- service key, after validating the form, and the function limits how
-- many requests one connection (5 an hour) and everyone (200 an hour) can
-- send. Only platform admins can read them or change their status.
-- =====================================================================

create table public.vip_leads (
  id           uuid primary key default gen_random_uuid(),
  club_name    text not null check (char_length(club_name) between 2 and 120),
  sport        text not null check (char_length(sport) between 2 and 60),
  city         text not null check (char_length(city) between 2 and 80),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  email        text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- Digits with the country code, as WhatsApp links need them (e.g. 34600111222).
  phone        text not null check (phone ~ '^[0-9]{8,15}$'),
  status       text not null default 'new' check (status in ('new', 'contacted', 'won', 'lost')),
  notes        text check (char_length(notes) <= 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index vip_leads_created_idx on public.vip_leads (created_at desc);

alter table public.vip_leads enable row level security;
revoke all on public.vip_leads from public, anon, authenticated;
grant select on public.vip_leads to authenticated;
grant update (status, notes) on public.vip_leads to authenticated;
grant all on public.vip_leads to service_role;

create policy vip_leads_platform_read on public.vip_leads
  for select to authenticated using ((select private.is_platform_admin()));
create policy vip_leads_platform_update on public.vip_leads
  for update to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));

create trigger vip_leads_touch before update on public.vip_leads
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- The only way in. p_ip_hash is a keyed hash of the visitor's address,
-- never the address itself.
-- ---------------------------------------------------------------------
create or replace function public.submit_vip_lead(
  p_ip_hash      text,
  p_club_name    text,
  p_sport        text,
  p_city         text,
  p_contact_name text,
  p_email        text,
  p_phone        text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := date_trunc('hour', now());
  v_hits  integer;
  v_id    uuid;
begin
  if p_ip_hash !~ '^[0-9a-f]{16,64}$' then
    raise exception 'invalid request' using errcode = '22023';
  end if;

  insert into private.rate_limit_hits as h (bucket, window_start, hits) values ('vip:' || p_ip_hash, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1 returning hits into v_hits;
  if v_hits > 5 then raise exception 'rate limited' using errcode = 'PT429'; end if;
  insert into private.rate_limit_hits as h (bucket, window_start, hits) values ('vip:all', v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1 returning hits into v_hits;
  if v_hits > 200 then raise exception 'rate limited' using errcode = 'PT429'; end if;

  insert into public.vip_leads (club_name, sport, city, contact_name, email, phone)
  values (trim(p_club_name), trim(p_sport), trim(p_city), trim(p_contact_name), lower(trim(p_email)), p_phone)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.submit_vip_lead(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_vip_lead(text, text, text, text, text, text, text) to service_role;
