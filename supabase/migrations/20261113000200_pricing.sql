-- =====================================================================
-- 2300 · Phase 12: the price (decided 6 Nov 2026)
--   One plan, everything included, no player limits: 49 € a month with
--   VAT included. White-label (no "con SportsClub") stays a paid extra
--   switched on by the platform. Founding clubs get their discount on
--   the invoice, not here.
-- =====================================================================

update public.plans
   set name = 'SportsClub',
       monthly_price_cents = 4900,  -- VAT included
       max_players = null,
       max_staff = null,
       is_public = true
 where key = 'base';

-- Everything that is built comes with the plan.
insert into public.plan_modules (plan_key, module_key)
select 'base', m.key from public.modules m where m.is_available
on conflict do nothing;

-- Clubs already on the plan get the new modules too (a module the
-- platform switched off by hand stays off: only missing rows are added).
insert into public.club_modules (club_id, module_key, enabled, source)
select s.club_id, pm.module_key, true, 'plan'
  from public.club_subscriptions s
  join public.plan_modules pm on pm.plan_key = s.plan_key
 where s.plan_key = 'base'
on conflict (club_id, module_key) do nothing;
