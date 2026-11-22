-- R2 · Three fixed profiles: Administrador, Entrenador, Jugador/familia.
--
--   * «Entrenador asistente» disappears: every assistant becomes a coach
--     (their groups, hours and profile move with them; nothing is lost).
--   * Permissions are fixed per profile: each club's coach permissions go
--     back to the platform defaults and no role can be customised any more
--     (the screen to edit them is gone from the app).
--   * Guardian and adult player stay separate roles inside (minors'
--     protection), shown to people as one profile: «Jugador / familia».

-- 1. Members: assistant → coach. A person who was both keeps the coach
--    row; whatever hung from the assistant row moves to it first.
create temp table r2_merge as
  select a.id as from_id, c.id as to_id, a.club_id
    from public.club_members a
    join public.club_members c on c.club_id = a.club_id and c.user_id = a.user_id and c.role = 'coach'
   where a.role = 'assistant';

delete from public.group_coaches g
 using r2_merge m
 where g.member_id = m.from_id
   and exists (select 1 from public.group_coaches g2 where g2.group_id = g.group_id and g2.member_id = m.to_id);
update public.group_coaches g set member_id = m.to_id from r2_merge m where g.member_id = m.from_id;
update public.coach_hours h set member_id = m.to_id from r2_merge m where h.member_id = m.from_id;
update public.training_sessions s set coach_member_id = m.to_id from r2_merge m where s.coach_member_id = m.from_id;
insert into public.coach_profiles (club_id, member_id, bio, specialties)
select cp.club_id, m.to_id, cp.bio, cp.specialties
  from public.coach_profiles cp join r2_merge m on cp.member_id = m.from_id
on conflict (member_id) do nothing;
delete from public.club_members a using r2_merge m where a.id = m.from_id;
drop table r2_merge;

update public.club_members set role = 'coach' where role = 'assistant';

-- 2. Invitations (pending or not) and announcement targets.
update public.invitations set role = 'coach' where role = 'assistant';
delete from public.announcement_targets t
 where t.kind = 'role' and t.role_key = 'assistant'
   and exists (select 1 from public.announcement_targets t2
                where t2.announcement_id = t.announcement_id and t2.kind = 'role' and t2.role_key = 'coach');
update public.announcement_targets set role_key = 'coach' where kind = 'role' and role_key = 'assistant';

-- 3. The role itself goes, with its permissions.
delete from public.club_role_permissions where role_key = 'assistant';
delete from public.role_permissions where role_key = 'assistant';
delete from public.roles where key = 'assistant';

-- 4. Fixed permissions: coaches get exactly the platform defaults in every club.
delete from public.club_role_permissions where role_key = 'coach';
insert into public.club_role_permissions (club_id, role_key, permission_key)
select c.id, rp.role_key, rp.permission_key
  from public.clubs c
  join public.role_permissions rp on rp.role_key = 'coach'
on conflict do nothing;

update public.roles set customizable = false;
