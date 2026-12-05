-- =====================================================================
-- Alta de clubes sin intervención (autoservicio) y quién paga cada club.
--
--   Tres puertas al mismo MAGMA, guardadas en club_subscriptions.billing:
--     self         el club se dio de alta solo: prueba gratis y luego
--                  suscripción mensual con tarjeta (Stripe Billing).
--     institution  lo paga una institución (Cabildo, ayuntamiento).
--     invoice      «a medida» o acuerdo propio: se factura a mano.
--   Un club cambia de puerta sin perder nada (lo cambia la plataforma).
--
--   La prueba dura plans.trial_days (30 por defecto, se cambia en la
--   consola, igual que el precio). Al acabar hay 7 días de gracia; después,
--   si un club «self» no paga, queda en solo lectura para su equipo
--   (las familias siguen viendo lo suyo) hasta que añada la tarjeta.
-- =====================================================================

alter table public.plans
  add column trial_days smallint not null default 30 check (trial_days between 1 and 90);

alter table public.club_subscriptions
  add column billing text not null default 'invoice' check (billing in ('self', 'institution', 'invoice')),
  add column signed_up_by uuid references public.profiles (id) on delete set null,
  add column terms_accepted_at timestamptz;

-- Clubs linked to an institution today are paid by it.
update public.club_subscriptions s set billing = 'institution'
 where exists (select 1 from public.club_institution_links l where l.club_id = s.club_id);

-- ---------------------------------------------------------------------
-- Estado de la suscripción de un club
-- ---------------------------------------------------------------------
-- Read-only: only clubs that pay by card themselves, once the trial (or
-- the last paid period) ended more than 7 days ago without a payment.
create or replace function private.club_billing(p_club uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'mode', s.billing,
    'status', s.status,
    'trial_ends_at', s.trial_ends_at,
    'period_end', s.current_period_end,
    'cancel_at', s.cancel_at,
    'has_card', s.stripe_subscription_id is not null,
    'read_only', s.billing = 'self' and not (
         s.status = 'active'
      or (s.status = 'trialing' and coalesce(s.trial_ends_at, now()) > now() - interval '7 days')
      or (s.status = 'past_due' and coalesce(s.current_period_end, s.trial_ends_at, now()) > now() - interval '7 days')
      or (s.status = 'canceled' and coalesce(s.current_period_end, now()) > now())
    )
  )
  from public.club_subscriptions s
  where s.club_id = p_club;
$$;

-- The app context carries the billing state (to show the notice and to
-- stop the club's staff from changing things while it is read-only).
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
    'sport',    club.sport,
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
    ),
    'billing', private.club_billing(club.id)
  )
  from club;
$$;

-- ---------------------------------------------------------------------
-- Alta de un club por su cuenta
-- ---------------------------------------------------------------------
-- Any signed-in person with a confirmed e-mail: the club is created with
-- them as its administrator and the trial of the public plan. At most 3
-- clubs per person this way (more go through us).
create or replace function public.signup_club(
  p_name     text,
  p_slug     text,
  p_sport    text,
  p_timezone text default 'Atlantic/Canary'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_plan public.plans;
  v_club uuid;
begin
  if v_uid is null or not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'confirm your e-mail first' using errcode = '42501';
  end if;
  select * into v_plan from public.plans p where p.key = 'base' and p.active and p.is_public;
  if v_plan.key is null then
    raise exception 'sign-up is closed' using errcode = '22023';
  end if;
  if (select count(*) from public.club_subscriptions s where s.signed_up_by = v_uid) >= 3 then
    raise exception 'too many clubs' using errcode = '22023';
  end if;
  if p_timezone not in ('Atlantic/Canary', 'Europe/Madrid') then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
  if exists (select 1 from public.clubs c where c.slug = lower(btrim(p_slug))) then
    raise exception 'slug taken' using errcode = '23505';
  end if;

  insert into public.clubs (name, slug, timezone, sport, status)
  values (btrim(p_name), lower(btrim(p_slug)), p_timezone, p_sport, 'trial')
  returning id into v_club;
  insert into public.club_branding (club_id, display_name) values (v_club, btrim(p_name));
  insert into public.club_subscriptions (club_id, plan_key, status, trial_ends_at, billing, signed_up_by, terms_accepted_at)
  values (v_club, v_plan.key, 'trialing', now() + make_interval(days => v_plan.trial_days), 'self', v_uid, now());
  insert into public.club_members (club_id, user_id, role) values (v_club, v_uid, 'admin');
  return v_club;
end;
$$;

-- Is this address free? (for the form, as you type)
create or replace function public.club_slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
     and lower(btrim(p_slug)) ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'
     and not exists (select 1 from public.clubs c where c.slug = lower(btrim(p_slug)));
$$;

-- What a club's admin sees on its subscription page.
create or replace function public.club_subscription(p_club uuid)
returns table (mode text, status public.subscription_status, trial_ends_at timestamptz, period_end timestamptz, cancel_at timestamptz,
               has_card boolean, read_only boolean, price_cents integer, plan_name text, stripe_customer_id text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'club.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select s.billing, s.status, s.trial_ends_at, s.current_period_end, s.cancel_at, s.stripe_subscription_id is not null,
           (private.club_billing(s.club_id) ->> 'read_only')::boolean, p.monthly_price_cents, p.name, s.stripe_customer_id
      from public.club_subscriptions s
      join public.plans p on p.key = s.plan_key
     where s.club_id = p_club;
end;
$$;

-- ---------------------------------------------------------------------
-- Consola de la plataforma
-- ---------------------------------------------------------------------
create or replace function public.platform_set_pricing(p_price_cents integer, p_trial_days integer, p_signup_open boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_price_cents not between 100 and 100000 or p_trial_days not between 1 and 90 then
    raise exception 'out of range' using errcode = '22023';
  end if;
  update public.plans set monthly_price_cents = p_price_cents, trial_days = p_trial_days, is_public = p_signup_open where key = 'base';
end;
$$;

-- Who pays a club, and (for the trial) until when it is free.
create or replace function public.platform_set_billing(p_club uuid, p_mode text, p_trial_ends_at timestamptz default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_mode not in ('self', 'institution', 'invoice') then
    raise exception 'unknown mode' using errcode = '22023';
  end if;
  update public.club_subscriptions
     set billing = p_mode,
         trial_ends_at = coalesce(p_trial_ends_at, trial_ends_at),
         status = case when p_trial_ends_at is not null and p_trial_ends_at > now() and stripe_subscription_id is null then 'trialing' else status end
   where club_id = p_club;
end;
$$;

create or replace function public.platform_billing()
returns table (club_id uuid, mode text, status public.subscription_status, trial_ends_at timestamptz, period_end timestamptz,
               has_card boolean, read_only boolean)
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
    select s.club_id, s.billing, s.status, s.trial_ends_at, s.current_period_end, s.stripe_subscription_id is not null,
           (private.club_billing(s.club_id) ->> 'read_only')::boolean
      from public.club_subscriptions s;
end;
$$;

revoke all on function public.signup_club(text, text, text, text), public.club_slug_available(text), public.club_subscription(uuid),
  public.platform_set_pricing(integer, integer, boolean), public.platform_set_billing(uuid, text, timestamptz), public.platform_billing()
  from public, anon;
grant execute on function public.signup_club(text, text, text, text), public.club_slug_available(text), public.club_subscription(uuid),
  public.platform_set_pricing(integer, integer, boolean), public.platform_set_billing(uuid, text, timestamptz), public.platform_billing()
  to authenticated, service_role;
