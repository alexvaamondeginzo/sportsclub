-- =====================================================================
-- 2200 · Phase 12: e-mail for announcements
--   Who receives an announcement by e-mail is exactly who can read it in
--   the app (same rules, evaluated as each member), minus the author and
--   family members who asked not to receive club communications.
--   Only the server (service_role) can call this: it returns addresses.
-- =====================================================================

create or replace function public.announcement_email_recipients(p_announcement uuid)
returns table (user_id uuid, email text, full_name text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a        public.announcements;
  v_prev_sub text := current_setting('request.jwt.claim.sub', true);
  v_m        record;
begin
  select * into v_a from public.announcements where id = p_announcement;
  if not found or not exists (select 1 from public.club_modules cm
                               where cm.club_id = v_a.club_id and cm.module_key = 'comms' and cm.enabled) then
    return;
  end if;

  for v_m in
    select distinct m.user_id
      from public.club_members m
      join public.clubs c on c.id = m.club_id and c.status in ('trial', 'active')
     where m.club_id = v_a.club_id and m.status = 'active' and m.user_id <> v_a.author_id
  loop
    -- The read rules use auth.uid(): evaluate them as this member.
    perform set_config('request.jwt.claim.sub', v_m.user_id::text, true);
    if private.can_read_announcement(v_a.club_id, v_a.id)
       -- Family-only members who turned club communications off for
       -- every one of their players are left out.
       and (exists (select 1 from public.club_members r
                     where r.club_id = v_a.club_id and r.user_id = v_m.user_id and r.status = 'active'
                       and r.role not in ('guardian'))
            or exists (select 1 from public.player_guardians g
                        where g.club_id = v_a.club_id and g.user_id = v_m.user_id and g.receives_comms)) then
      return query
        select u.id, u.email::text, p.full_name
          from auth.users u left join public.profiles p on p.id = u.id
         where u.id = v_m.user_id and u.email is not null and u.email_confirmed_at is not null;
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub', coalesce(v_prev_sub, ''), true);
end;
$$;

revoke execute on function public.announcement_email_recipients(uuid) from public, anon, authenticated;
grant execute on function public.announcement_email_recipients(uuid) to service_role;
