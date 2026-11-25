-- =====================================================================
-- Fase 1 (Cabildo): lo que una administración pide a un club.
--
--   1. Ficha: sexo, municipio y deporte adaptado (estadísticas de
--      igualdad e inclusión).
--   2. player_care: contacto de emergencia y datos de salud esenciales.
--      Los ven la directiva, el entrenador del jugador y su familia;
--      los escriben la directiva y la familia. Los de salud solo con el
--      consentimiento «health» en vigor. Auditoría sin contenido.
--   3. club_documents + bucket privado «club-files»: documentos con
--      caducidad de jugadores (DNI, licencia, reconocimiento, seguro),
--      de miembros (certificado negativo, titulación, formación), del
--      club (protocolo de protección) y facturas de gastos.
--   4. (Autorizaciones: los consentimientos de siempre, más «travel» y
--      «health», añadidos en 20261125000150.)
--   5. Protección de menores (LOPIVI): delegado del club, contacto,
--      validez de los certificados, peticiones de ayuda que solo ve el
--      delegado (o la directiva si no hay delegado) y sus notas.
--   6. expenses: gastos con factura, para la cuenta del club y la
--      justificación de subvenciones.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Ficha
-- ---------------------------------------------------------------------
alter table public.players
  add column sex text check (sex is null or sex in ('female', 'male', 'other')),
  add column municipality text check (municipality is null or char_length(btrim(municipality)) between 1 and 80),
  add column adapted boolean not null default false;

-- ---------------------------------------------------------------------
-- 2. Emergencia y salud
-- ---------------------------------------------------------------------
create table public.player_care (
  player_id       uuid primary key,
  club_id         uuid not null,
  emergency_name  text check (emergency_name is null or char_length(btrim(emergency_name)) between 1 and 120),
  emergency_phone text check (emergency_phone is null or char_length(btrim(emergency_phone)) between 3 and 32),
  allergies       text check (allergies is null or char_length(allergies) <= 1000),
  conditions      text check (conditions is null or char_length(conditions) <= 1000),
  medication      text check (medication is null or char_length(medication) <= 1000),
  notes           text check (notes is null or char_length(notes) <= 1000),
  updated_by      uuid references public.profiles (id) on delete set null,
  updated_at      timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
-- Health data only while the «health» consent is in force.
create or replace function private.player_care_needs_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.allergies is not null or new.conditions is not null or new.medication is not null or new.notes is not null)
     and not exists (select 1 from public.consents c
                      where c.player_id = new.player_id and c.kind = 'health' and c.revoked_at is null) then
    raise exception 'health data need the health consent' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger player_care_needs_consent before insert or update on public.player_care
  for each row execute function private.player_care_needs_consent();

-- Withdrawing the consent erases the health data and medical checks (the emergency contact stays).
create or replace function private.health_consent_revoked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'health' and new.revoked_at is not null and old.revoked_at is null then
    update public.player_care
       set allergies = null, conditions = null, medication = null, notes = null
     where player_id = new.player_id;
    -- The medical checks go too; their files are removed by the nightly clean-up of orphan files.
    delete from public.club_documents where player_id = new.player_id and kind = 'medical';
  end if;
  return new;
end;
$$;
create trigger consents_health_revoked after update of revoked_at on public.consents
  for each row execute function private.health_consent_revoked();

create trigger player_care_prevent_club_change before update of club_id on public.player_care
  for each row execute function private.prevent_club_change();
create trigger player_care_updated_at before update on public.player_care
  for each row execute function private.set_updated_at();
create trigger audit_player_care after insert or update or delete on public.player_care
  for each row execute function private.audit('keys');

alter table public.player_care enable row level security;
create policy "player_care: staff in scope and family read" on public.player_care
  for select to authenticated
  using (private.has_module(club_id, 'players')
         and (private.staff_sees_player(club_id, player_id) or private.is_family_of(player_id, false)));
create policy "player_care: managers and family write" on public.player_care
  for insert to authenticated
  with check (private.has_module(club_id, 'players')
              and (private.has_permission(club_id, 'players.write') or private.is_family_of(player_id, true))
              and updated_by = (select auth.uid()));
create policy "player_care: managers and family update" on public.player_care
  for update to authenticated
  using (private.has_module(club_id, 'players')
         and (private.has_permission(club_id, 'players.write') or private.is_family_of(player_id, true)))
  with check (private.has_module(club_id, 'players')
              and (private.has_permission(club_id, 'players.write') or private.is_family_of(player_id, true))
              and updated_by = (select auth.uid()));
create policy "player_care: managers delete" on public.player_care
  for delete to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));

revoke all on public.player_care from anon, authenticated;
grant select, insert, update, delete on public.player_care to authenticated;
grant all on public.player_care to service_role;

-- ---------------------------------------------------------------------
-- 3. Documentos
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-files', 'club-files', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create table public.club_documents (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  owner       text not null check (owner in ('player', 'member', 'club', 'expense')),
  player_id   uuid,
  member_id   uuid,
  kind        text not null check (kind in ('id_card', 'license', 'medical', 'insurance', 'background_check',
                                            'qualification', 'protection_training', 'protocol', 'invoice', 'other')),
  title       text not null check (char_length(btrim(title)) between 1 and 120),
  file_path   text not null unique check (file_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$'),
  issued_on   date,
  expires_on  date check (expires_on is null or issued_on is null or expires_on >= issued_on),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  check ((owner = 'player') = (player_id is not null)),
  check ((owner = 'member') = (member_id is not null)),
  check (owner <> 'player' or kind in ('id_card', 'license', 'medical', 'insurance', 'other')),
  check (owner <> 'member' or kind in ('background_check', 'qualification', 'protection_training', 'other')),
  check (owner <> 'club' or kind in ('protocol', 'other')),
  check (owner <> 'expense' or kind = 'invoice'),
  check (split_part(file_path, '/', 1) = club_id::text),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, member_id) references public.club_members (club_id, id) on delete cascade,
  unique (club_id, id)
);
create index club_documents_player_idx on public.club_documents (player_id) where player_id is not null;
create index club_documents_member_idx on public.club_documents (member_id) where member_id is not null;
create index club_documents_club_idx on public.club_documents (club_id, owner, kind);

create trigger club_documents_prevent_club_change before update of club_id on public.club_documents
  for each row execute function private.prevent_club_change();
create trigger audit_club_documents after insert or update or delete on public.club_documents
  for each row execute function private.audit('full');

-- A medical check is health data: only while the «health» consent is in force.
create or replace function private.medical_needs_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'medical' and not exists (select 1 from public.consents c
                                           where c.player_id = new.player_id and c.kind = 'health' and c.revoked_at is null) then
    raise exception 'medical documents need the health consent' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger club_documents_medical_consent before insert on public.club_documents
  for each row execute function private.medical_needs_consent();

-- Who may see / write each kind of document.
create or replace function private.can_read_document(p_club uuid, p_owner text, p_player uuid, p_member uuid, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_owner
    -- A minor's ID card: the board and the family only, never every coach.
    when 'player'  then private.has_module(p_club, 'players')
                        and (private.is_family_of(p_player, false)
                             or private.has_permission(p_club, 'players.read.all')
                             or (p_kind <> 'id_card' and private.staff_sees_player(p_club, p_player)))
    when 'member'  then private.has_permission(p_club, 'members.manage') or private.is_own_member(p_member)
    when 'club'    then private.is_member(p_club)
    when 'expense' then private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.read.all')
    else false
  end;
$$;

create or replace function private.can_write_document(p_club uuid, p_owner text, p_player uuid, p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_owner
    when 'player'  then private.has_module(p_club, 'players')
                        and (private.has_permission(p_club, 'players.write') or private.is_family_of(p_player, true))
    when 'member'  then private.has_permission(p_club, 'members.manage')
                        or (private.is_own_member(p_member) and private.is_member(p_club))
    when 'club'    then private.has_permission(p_club, 'club.manage')
    when 'expense' then private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.write')
    else false
  end;
$$;

alter table public.club_documents enable row level security;
create policy "club_documents: read by scope" on public.club_documents
  for select to authenticated
  using (private.can_read_document(club_id, owner, player_id, member_id, kind));
create policy "club_documents: write by scope" on public.club_documents
  for insert to authenticated
  with check (private.can_write_document(club_id, owner, player_id, member_id)
              and uploaded_by = (select auth.uid()));
create policy "club_documents: dates by scope" on public.club_documents
  for update to authenticated
  using (private.can_write_document(club_id, owner, player_id, member_id))
  with check (private.can_write_document(club_id, owner, player_id, member_id));
-- Families and members delete what they uploaded; managers anything in scope.
create policy "club_documents: delete by scope" on public.club_documents
  for delete to authenticated
  using (private.can_write_document(club_id, owner, player_id, member_id)
         and (uploaded_by = (select auth.uid())
              or private.has_permission(club_id, case owner when 'player' then 'players.write'
                                                            when 'member' then 'members.manage'
                                                            when 'club' then 'club.manage'
                                                            else 'treasury.write' end)));

revoke all on public.club_documents from anon, authenticated;
grant select, insert, delete on public.club_documents to authenticated;
grant update (title, issued_on, expires_on) on public.club_documents to authenticated;
grant all on public.club_documents to service_role;
revoke execute on function private.can_read_document(uuid, text, uuid, uuid, text) from public, anon;
revoke execute on function private.can_write_document(uuid, text, uuid, uuid) from public, anon;
grant execute on function private.can_read_document(uuid, text, uuid, uuid, text) to authenticated, service_role;
grant execute on function private.can_write_document(uuid, text, uuid, uuid) to authenticated, service_role;

-- Storage: "<club_id>/<uuid>.<ext>". Members upload into their club's
-- folder; a file is readable exactly when its document row is.
create or replace function private.file_club(p_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$' then
    return null;
  end if;
  return split_part(p_name, '/', 1)::uuid;
end;
$$;

create policy "club-files: members upload to their club" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'club-files' and private.file_club(name) is not null and private.is_member(private.file_club(name)));
-- Whether any document points to a file, whoever can see it (bypasses RLS on purpose).
create or replace function private.file_has_document(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.club_documents d where d.file_path = p_name);
$$;
revoke execute on function private.file_has_document(text) from public, anon;
grant execute on function private.file_has_document(text) to authenticated, service_role;

-- (The uploader also sees a file of their own that has no document yet:
-- Storage needs that to roll back a refused upload. Once a document points
-- to the file, only the document's rules count.)
create policy "club-files: read with the document" on storage.objects
  for select to authenticated
  using (bucket_id = 'club-files'
         and (exists (select 1 from public.club_documents d where d.file_path = name)
              or (owner = (select auth.uid()) and not private.file_has_document(name))));
-- Delete: whoever may write the document; the board; or the uploader of a
-- file that never got its document (the app rolls back a refused upload).
create policy "club-files: delete with the document" on storage.objects
  for delete to authenticated
  using (bucket_id = 'club-files'
         and (exists (select 1 from public.club_documents d
                       where d.file_path = name
                         and private.can_write_document(d.club_id, d.owner, d.player_id, d.member_id))
              or (private.file_club(name) is not null and private.has_permission(private.file_club(name), 'club.manage'))
              or (owner = (select auth.uid()) and not private.file_has_document(name))));

-- Files that never got (or lost) their document, older than a day: the
-- nightly job removes them through the Storage API. Server only.
create or replace function public.orphan_club_files(p_limit integer default 500)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
    from storage.objects o
   where o.bucket_id = 'club-files'
     and o.created_at < now() - interval '1 day'
     and not exists (select 1 from public.club_documents d where d.file_path = o.name)
   order by o.created_at
   limit least(greatest(p_limit, 1), 1000);
$$;
revoke execute on function public.orphan_club_files(integer) from public, anon, authenticated;
grant execute on function public.orphan_club_files(integer) to service_role;

-- ---------------------------------------------------------------------
-- 5. Protección de menores
-- ---------------------------------------------------------------------
alter table public.clubs
  add column protection_delegate uuid,
  add column protection_email text check (protection_email is null or protection_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add column protection_phone text check (protection_phone is null or char_length(btrim(protection_phone)) between 3 and 32),
  add column certificate_months smallint not null default 12 check (certificate_months between 1 and 60),
  add constraint clubs_protection_delegate_fk foreign key (id, protection_delegate)
    references public.club_members (club_id, id) on delete set null (protection_delegate);
grant update (protection_delegate, protection_email, protection_phone, certificate_months) on public.clubs to authenticated;

-- The delegate is an active staff member of the club.
create or replace function private.validate_protection_delegate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.protection_delegate is not null and new.protection_delegate is distinct from old.protection_delegate
     and not exists (select 1 from public.club_members m
                      where m.id = new.protection_delegate and m.club_id = new.id
                        and m.status = 'active' and m.role in ('admin', 'coach')) then
    raise exception 'the delegate must be an active admin or coach of the club' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger clubs_protection_delegate before update of protection_delegate on public.clubs
  for each row execute function private.validate_protection_delegate();

-- Who handles a help request: the delegate it was sent to, while they are
-- active staff; if they are gone, the club's current delegate. Requests
-- sent while there was no delegate go to the board. Naming a new delegate
-- (or oneself) never opens requests that were sent to someone else.
create or replace function private.is_active_staff_user(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.club_members m
                  where m.id = p_member and m.user_id = auth.uid() and m.status = 'active' and m.role in ('admin', 'coach'));
$$;

create or replace function private.handles_request(p_club uuid, p_handler uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_handler is null then private.has_permission(p_club, 'club.manage')
    when exists (select 1 from public.club_members m where m.id = p_handler and m.status = 'active' and m.role in ('admin', 'coach'))
      then private.is_active_staff_user(p_handler)
    else private.is_active_staff_user((select c.protection_delegate from public.clubs c where c.id = p_club))
  end;
$$;
revoke execute on function private.is_active_staff_user(uuid) from public, anon;
grant execute on function private.is_active_staff_user(uuid) to authenticated, service_role;
revoke execute on function private.handles_request(uuid, uuid) from public, anon;
grant execute on function private.handles_request(uuid, uuid) to authenticated, service_role;

-- What any member sees on «Pedir ayuda».
create or replace function public.protection_contact(p_club uuid)
returns table (delegate_name text, email text, phone text, has_delegate boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(pr.full_name), ''), c.protection_email, c.protection_phone, c.protection_delegate is not null
    from public.clubs c
    left join public.club_members m on m.id = c.protection_delegate
    left join public.profiles pr on pr.id = m.user_id
   where c.id = p_club and private.is_member(p_club);
$$;
revoke execute on function public.protection_contact(uuid) from public, anon;
grant execute on function public.protection_contact(uuid) to authenticated, service_role;

create table public.protection_requests (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message       text not null check (char_length(btrim(message)) between 10 and 4000),
  wants_contact boolean not null default true,
  contact_phone text check (contact_phone is null or char_length(btrim(contact_phone)) between 3 and 32),
  status        text not null default 'open' check (status in ('open', 'in_progress', 'closed')),
  -- The delegate when it was sent (null: there was none, so the board handles it). Set by the database.
  handler       uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (club_id, handler) references public.club_members (club_id, id) on delete set null (handler),
  unique (club_id, id)
);
create or replace function private.protection_request_handler()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select m.id into new.handler
    from public.clubs c
    join public.club_members m on m.id = c.protection_delegate
   where c.id = new.club_id and m.status = 'active' and m.role in ('admin', 'coach');
  return new;
end;
$$;
create trigger protection_requests_handler before insert on public.protection_requests
  for each row execute function private.protection_request_handler();
create index protection_requests_club_idx on public.protection_requests (club_id, status, created_at desc);
create trigger protection_requests_prevent_club_change before update of club_id on public.protection_requests
  for each row execute function private.prevent_club_change();
create trigger protection_requests_updated_at before update on public.protection_requests
  for each row execute function private.set_updated_at();
create trigger protection_requests_throttle before insert on public.protection_requests
  for each row execute function private.throttle('protection_request', '5', '3600');
-- Logged without its content: the request is confidential.
create trigger audit_protection_requests after insert or update or delete on public.protection_requests
  for each row execute function private.audit('keys');

alter table public.protection_requests enable row level security;
create policy "protection_requests: members write their own" on public.protection_requests
  for insert to authenticated
  with check (private.is_member(club_id) and created_by = (select auth.uid()) and status = 'open');
create policy "protection_requests: author and handler read" on public.protection_requests
  for select to authenticated
  using (created_by = (select auth.uid()) or private.handles_request(club_id, handler));
create policy "protection_requests: handler updates the status" on public.protection_requests
  for update to authenticated
  using (private.handles_request(club_id, handler))
  with check (private.handles_request(club_id, handler));
revoke all on public.protection_requests from anon, authenticated;
grant select, insert on public.protection_requests to authenticated;
grant update (status) on public.protection_requests to authenticated;
grant all on public.protection_requests to service_role;

-- The handler's notes: never seen by whoever asked.
create table public.protection_notes (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null,
  request_id uuid not null,
  author_id  uuid references public.profiles (id) on delete set null default auth.uid(),
  body       text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (club_id, request_id) references public.protection_requests (club_id, id) on delete cascade
);
create index protection_notes_request_idx on public.protection_notes (request_id, created_at);
create trigger protection_notes_prevent_club_change before update of club_id on public.protection_notes
  for each row execute function private.prevent_club_change();
create trigger audit_protection_notes after insert or update or delete on public.protection_notes
  for each row execute function private.audit('keys');
alter table public.protection_notes enable row level security;
create or replace function private.handles_request_id(p_request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.protection_requests r where r.id = p_request and private.handles_request(r.club_id, r.handler));
$$;
revoke execute on function private.handles_request_id(uuid) from public, anon;
grant execute on function private.handles_request_id(uuid) to authenticated, service_role;
create policy "protection_notes: handler reads" on public.protection_notes
  for select to authenticated using (private.handles_request_id(request_id));
create policy "protection_notes: handler writes" on public.protection_notes
  for insert to authenticated
  with check (private.handles_request_id(request_id) and author_id = (select auth.uid()));
revoke all on public.protection_notes from anon, authenticated;
grant select, insert on public.protection_notes to authenticated;
grant all on public.protection_notes to service_role;

-- ---------------------------------------------------------------------
-- 6. Gastos
-- ---------------------------------------------------------------------
create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  spent_on     date not null,
  category     text not null check (category in ('facilities', 'equipment', 'referees', 'licenses', 'travel', 'staff',
                                                 'insurance', 'training', 'admin', 'other')),
  concept      text not null check (char_length(btrim(concept)) between 1 and 200),
  supplier     text check (supplier is null or char_length(btrim(supplier)) between 1 and 120),
  amount_cents integer not null check (amount_cents between 1 and 100000000),
  method       text not null default 'bank_transfer' check (method in ('bank_transfer', 'cash', 'card', 'direct_debit', 'other')),
  subsidy_line text check (subsidy_line is null or char_length(btrim(subsidy_line)) between 1 and 120),
  document_id  uuid,
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  foreign key (club_id, document_id) references public.club_documents (club_id, id) on delete set null (document_id)
);
create index expenses_club_idx on public.expenses (club_id, spent_on desc);
create trigger expenses_prevent_club_change before update of club_id on public.expenses
  for each row execute function private.prevent_club_change();
create trigger expenses_updated_at before update on public.expenses
  for each row execute function private.set_updated_at();
create trigger audit_expenses after insert or update or delete on public.expenses
  for each row execute function private.audit('full');

alter table public.expenses enable row level security;
create policy "expenses: treasury reads" on public.expenses
  for select to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.read.all'));
create policy "expenses: treasury writes" on public.expenses
  for insert to authenticated
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));
create policy "expenses: treasury updates" on public.expenses
  for update to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));
create policy "expenses: treasury deletes" on public.expenses
  for delete to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));
revoke all on public.expenses from anon, authenticated;
grant select, insert, delete on public.expenses to authenticated;
grant update (spent_on, category, concept, supplier, amount_cents, method, subsidy_line, document_id) on public.expenses to authenticated;
grant all on public.expenses to service_role;

-- Who to e-mail when a help request arrives: its handler (the delegate),
-- or the admins when it went to the board. Server only: never the content.
create or replace function public.protection_handler_emails(p_request uuid)
returns table (user_id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text
    from public.protection_requests r
    join public.club_members m
      on (r.handler is not null and m.id = r.handler)
      or (r.handler is null and m.club_id = r.club_id and m.role = 'admin')
    join auth.users u on u.id = m.user_id
   where r.id = p_request and m.status = 'active' and u.email is not null;
$$;
revoke execute on function public.protection_handler_emails(uuid) from public, anon, authenticated;
grant execute on function public.protection_handler_emails(uuid) to service_role;

-- Who sent a help request, for whoever handles it (profiles are not
-- otherwise visible across roles).
create or replace function public.protection_request_author(p_request uuid)
returns table (full_name text, email text, phone text)
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(p.full_name), ''), u.email::text, p.phone
    from public.protection_requests r
    join public.profiles p on p.id = r.created_by
    left join auth.users u on u.id = r.created_by
   where r.id = p_request and private.handles_request(r.club_id, r.handler);
$$;
revoke execute on function public.protection_request_author(uuid) from public, anon;
grant execute on function public.protection_request_author(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 7. Memoria de temporada: las cifras de un periodo para la memoria del
--    club y la justificación de subvenciones. Solo la directiva; la
--    parte económica, solo con acceso a pagos.
-- ---------------------------------------------------------------------
create or replace function public.season_report(p_club uuid, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_months  integer;
  v_players jsonb;
  v_staff   jsonb;
  v_act     jsonb;
  v_comp    jsonb;
  v_prot    jsonb;
  v_eco     jsonb := null;
begin
  if not private.has_permission(p_club, 'club.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    raise exception 'invalid period' using errcode = '22023';
  end if;
  select certificate_months into v_months from public.clubs where id = p_club;

  -- Players who belonged to the club at some point of the period.
  with pl as (
    select p.*, coalesce(c.name, 'Sin categoría') as category, c.min_age
      from public.players p
      left join public.categories c on c.id = p.category_id
     where p.club_id = p_club
       and p.joined_on <= p_to
       and (p.left_on is null or p.left_on >= p_from)
       and (p.status <> 'left' or p.left_on is not null)
  )
  select jsonb_build_object(
    'total',    (select count(*) from pl),
    'female',   (select count(*) from pl where sex = 'female'),
    'male',     (select count(*) from pl where sex = 'male'),
    'other',    (select count(*) from pl where sex = 'other'),
    'unknown',  (select count(*) from pl where sex is null),
    'adapted',  (select count(*) from pl where adapted),
    'minors',   (select count(*) from pl where birth_date > (p_to - interval '18 years')::date),
    'joined',   (select count(*) from pl where joined_on between p_from and p_to),
    'left',     (select count(*) from pl where left_on between p_from and p_to),
    'by_category', coalesce((select jsonb_agg(x order by x.min_age nulls last, x.category) from (
        select category, min(min_age) as min_age, count(*) as total,
               count(*) filter (where sex = 'female') as female, count(*) filter (where sex = 'male') as male,
               count(*) filter (where sex = 'other') as other, count(*) filter (where sex is null) as unknown
          from pl group by category) x), '[]'::jsonb),
    'by_municipality', coalesce((select jsonb_agg(x order by x.total desc, x.municipality) from (
        select coalesce(municipality, 'Sin indicar') as municipality, count(*) as total
          from pl group by 1) x), '[]'::jsonb)
  ) into v_players;

  -- Staff and their background checks (valid on the last day of the period).
  with st as (
    select distinct m.user_id, bool_or(m.role = 'coach') over (partition by m.user_id) as coach
      from public.club_members m
     where m.club_id = p_club and m.status = 'active' and m.role in ('admin', 'coach')
  ), certs as (
    select m.user_id, max(d.issued_on) as issued
      from public.club_documents d
      join public.club_members m on m.id = d.member_id
     where d.club_id = p_club and d.kind = 'background_check' and d.issued_on is not null
     group by m.user_id
  )
  select jsonb_build_object(
    'people',  (select count(distinct user_id) from st),
    'coaches', (select count(distinct user_id) from st where coach),
    'certificates_valid', (select count(*) from (select distinct st.user_id from st
                             join certs on certs.user_id = st.user_id
                            where (certs.issued + make_interval(months => v_months))::date >= p_to) x),
    'training', (select count(distinct m.user_id) from public.club_documents d join public.club_members m on m.id = d.member_id
                  where d.club_id = p_club and d.kind = 'protection_training')
  ) into v_staff;

  -- Training activity.
  with s as (
    select * from public.training_sessions
     where club_id = p_club and status = 'completed'
       and starts_at >= p_from::timestamptz and starts_at < (p_to + 1)::timestamptz
  ), a as (
    select a.status from public.attendance a join s on s.id = a.session_id
  )
  select jsonb_build_object(
    'groups',   (select count(*) from public.groups where club_id = p_club and active),
    'sessions', (select count(*) from s),
    'hours',    coalesce((select round(sum(extract(epoch from (ends_at - starts_at))) / 3600.0, 1) from s), 0),
    'attendance_records', (select count(*) from a),
    'attendance_rate', (select case when count(*) = 0 then null
                                    else round(100.0 * count(*) filter (where status in ('present', 'late')) / count(*)) end from a),
    'coach_hours', coalesce((select round(sum(minutes) / 60.0, 1) from public.coach_hours
                              where club_id = p_club and worked_on between p_from and p_to), 0)
  ) into v_act;

  -- Competition, whatever the sport.
  with g as (
    select * from public.games where club_id = p_club and status = 'played'
       and starts_at >= p_from::timestamptz and starts_at < (p_to + 1)::timestamptz
  )
  select jsonb_build_object(
    'games', (select count(*) from g),
    'won',   (select count(*) from g where score_for > score_against),
    'drawn', (select count(*) from g where score_for = score_against),
    'lost',  (select count(*) from g where score_for < score_against),
    'meets', (select count(*) from public.meets where club_id = p_club and held_on between p_from and p_to),
    'meet_athletes', (select count(distinct r.player_id) from public.meet_results r join public.meets m on m.id = r.meet_id
                       where m.club_id = p_club and m.held_on between p_from and p_to),
    'podiums', (select count(*) from public.meet_results r join public.meets m on m.id = r.meet_id
                 where m.club_id = p_club and m.held_on between p_from and p_to and r.position between 1 and 3),
    'tournaments', (select count(*) from public.tournaments where club_id = p_club
                     and coalesce(starts_on, created_at::date) between p_from and p_to),
    'matches', (select count(*) from public.tournament_matches tm join public.tournaments t on t.id = tm.tournament_id
                 where t.club_id = p_club and tm.status = 'played' and coalesce(tm.recorded_at, tm.scheduled_at)::date between p_from and p_to)
  ) into v_comp;

  select jsonb_build_object(
    'has_delegate', exists (select 1 from public.clubs c join public.club_members m on m.id = c.protection_delegate
                             where c.id = p_club and m.status = 'active'),
    'has_protocol', exists (select 1 from public.club_documents where club_id = p_club and kind = 'protocol'),
    'data_consent', (select count(distinct player_id) from public.consents
                      where club_id = p_club and kind = 'data_processing' and revoked_at is null),
    'image_consent', (select count(distinct player_id) from public.consents
                       where club_id = p_club and kind = 'image_rights' and revoked_at is null)
  ) into v_prot;

  if private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.read.all') then
    with inc as (
      select ch.kind::text as kind, sum(p.amount_cents) as cents
        from public.payments p join public.charges ch on ch.id = p.charge_id
       where p.club_id = p_club and p.paid_on between p_from and p_to
       group by 1
    ), exp as (
      select category, sum(amount_cents) as cents, count(*) as n
        from public.expenses where club_id = p_club and spent_on between p_from and p_to group by 1
    )
    select jsonb_build_object(
      'income_cents',   coalesce((select sum(cents) from inc), 0),
      'income',         coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'cents', cents) order by cents desc) from inc), '[]'::jsonb),
      'expenses_cents', coalesce((select sum(cents) from exp), 0),
      'expenses',       coalesce((select jsonb_agg(jsonb_build_object('category', category, 'cents', cents, 'count', n) order by cents desc) from exp), '[]'::jsonb),
      'invoices_missing', (select count(*) from public.expenses where club_id = p_club and spent_on between p_from and p_to and document_id is null),
      'subsidy_lines',  coalesce((select jsonb_agg(jsonb_build_object('line', subsidy_line, 'cents', cents, 'count', n) order by subsidy_line) from (
                           select subsidy_line, sum(amount_cents) as cents, count(*) as n from public.expenses
                            where club_id = p_club and spent_on between p_from and p_to and subsidy_line is not null group by 1) x), '[]'::jsonb)
    ) into v_eco;
  end if;

  return jsonb_build_object('from', p_from, 'to', p_to, 'players', v_players, 'staff', v_staff, 'activity', v_act,
                            'competition', v_comp, 'protection', v_prot, 'economy', v_eco);
end;
$$;
revoke execute on function public.season_report(uuid, date, date) from public, anon;
grant execute on function public.season_report(uuid, date, date) to authenticated, service_role;
