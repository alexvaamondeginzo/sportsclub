-- J1 · Invite every family at once (after an import, for example).
--
--   Players with a contact e-mail, no linked family and no open
--   invitation get one. Siblings that share an e-mail get ONE
--   invitation covering all of them. Adults (18 or older, by birth date)
--   are invited as the player themselves; everyone else, and anyone
--   without a birth date, as their guardian.
--
--   p_dry_run = true only counts (no tokens, nothing written), so the
--   screen can say "12 familias" before the button is pressed.

create or replace function public.invite_pending_families(
  p_club    uuid,
  p_dry_run boolean default false,
  p_limit   integer default 200
)
returns table (email text, role text, player_count integer, token text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_row record;
  v_token text;
begin
  if not (private.has_module(p_club, 'players') and private.has_permission(p_club, 'players.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  for v_row in
    with candidates as (
      select p.id,
             lower(trim(p.contact_email)) as email,
             case when p.birth_date is not null and p.birth_date <= current_date - interval '18 years'
                  then 'player' else 'guardian' end as role
        from public.players p
       where p.club_id = p_club
         and p.status = 'active'
         and p.contact_email is not null
         and p.user_id is null
         and not exists (select 1 from public.player_guardians g where g.player_id = p.id)
         and not exists (
           select 1 from public.invitations i
            where i.club_id = p_club and p.id = any (i.player_ids)
              and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
         )
    ),
    grouped as (
      -- One invitation per guardian e-mail (siblings together); one per adult player.
      select c.email, c.role, array_agg(c.id order by c.id) as player_ids
        from candidates c where c.role = 'guardian'
       group by c.email, c.role
      union all
      select c.email, c.role, array[c.id] from candidates c where c.role = 'player'
    )
    select g.email, g.role, g.player_ids from grouped g
     order by g.email, g.role
     limit greatest(1, least(coalesce(p_limit, 200), 200))
  loop
    v_token := null;
    if not p_dry_run then
      v_token := encode(extensions.gen_random_bytes(32), 'hex');
      insert into public.invitations (club_id, email, role, player_ids, token_hash, invited_by,
                                      guardian_relationship, guardian_can_manage, guardian_receives_comms)
      values (p_club, v_row.email, v_row.role, v_row.player_ids,
              encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid(),
              case when v_row.role = 'guardian' then 'legal_guardian'::public.guardian_relationship end,
              case when v_row.role = 'guardian' then true end,
              case when v_row.role = 'guardian' then true end);
    end if;
    email := v_row.email;
    role := v_row.role;
    player_count := cardinality(v_row.player_ids);
    token := v_token;
    return next;
  end loop;
end;
$$;

revoke execute on function public.invite_pending_families(uuid, boolean, integer) from public, anon;
grant execute on function public.invite_pending_families(uuid, boolean, integer) to authenticated, service_role;
