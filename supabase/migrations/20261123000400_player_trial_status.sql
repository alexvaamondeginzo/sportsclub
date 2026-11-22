-- R2 · «A prueba»: a player who came to try. Alone in its file because a
-- new enum value cannot be used in the same transaction that adds it
-- (the next migration uses it).
alter type public.player_status add value if not exists 'trial' before 'active';
