-- =====================================================================
-- Brand: the platform is now called GNZ (formerly SportsClub).
--   * The single plan takes the new name. Prices, modules and every club's
--     subscription stay exactly as they were.
-- =====================================================================

update public.plans
   set name = 'GNZ'
 where key = 'base'
   and name = 'SportsClub';
