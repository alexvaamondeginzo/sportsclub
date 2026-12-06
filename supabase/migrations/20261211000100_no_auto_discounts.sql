-- =====================================================================
-- Sin descuentos automáticos de hermanos ni de familia numerosa.
--   Cada club decide cómo cobra a cada familia: si un jugador paga otra
--   cantidad, se pone un importe propio en su ficha económica. La app ya
--   no enseña las reglas; aquí se ponen a cero para que los próximos
--   recibos no apliquen ninguna. Los recibos ya creados no cambian y el
--   pago a plazos sigue igual.
-- =====================================================================

update public.treasury_settings
   set sibling_second_pct = 0, sibling_third_pct = 0, large_family_pct = 0
 where sibling_second_pct > 0 or sibling_third_pct > 0 or large_family_pct > 0;

update public.players
   set large_family = false, large_family_until = null
 where large_family or large_family_until is not null;
