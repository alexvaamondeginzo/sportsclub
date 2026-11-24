-- =====================================================================
-- Marca: la plataforma pasa a llamarse MAGMA (antes GNZ).
--   * El plan único toma el nombre nuevo.
--   * El precio queda sin decidir (null): la app ya no muestra precio
--     mientras se decide cómo se vende. Módulos y suscripciones de cada
--     club no cambian.
-- =====================================================================

update public.plans
   set name = 'MAGMA',
       monthly_price_cents = null
 where key = 'base';
