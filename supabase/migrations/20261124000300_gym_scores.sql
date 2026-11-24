-- Gimnasia: las marcas son puntuaciones (más es mejor), por aparato.
-- meet_results.score_milli guarda la nota en milésimas (13,450 → 13450).
-- Cada marca es una sola cosa: tiempo, distancia o puntuación.

alter table public.meet_results
  add column score_milli integer check (score_milli is null or score_milli between 1 and 99999);

alter table public.meet_results drop constraint meet_results_check;
alter table public.meet_results
  add constraint meet_results_one_mark check (num_nonnulls(time_ms, distance_cm, score_milli) = 1);

grant insert (score_milli) on public.meet_results to authenticated;
grant update (score_milli) on public.meet_results to authenticated;
