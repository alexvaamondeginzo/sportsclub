-- =====================================================================
-- Domiciliación bancaria SEPA (adeudos directos CORE).
--   * Ajustes: identificador de acreedor SEPA del club (lo da su banco) y,
--     opcional, el BIC de su cuenta. El IBAN ya estaba en los ajustes.
--   * Mandatos: la autorización de cada familia para cargar los recibos de
--     un jugador en su cuenta. Los firma la familia en la app o los apunta
--     el club (firmados en papel). Uno en vigor por jugador; cambiar de
--     cuenta crea uno nuevo. Los IBAN solo los leen quien lleva los pagos
--     y la propia familia.
--   * Remesas: el club elige la fecha de cobro y hasta qué vencimiento;
--     entran los recibos pendientes de jugadores con mandato que no estén
--     ya en otra remesa. La app genera el fichero pain.008 y el club lo sube
--     a su banco. Al confirmarse el cobro se apuntan los pagos (forma
--     «domiciliación»); una devolución borra su pago y el recibo vuelve a
--     quedar pendiente.
-- El dinero nunca pasa por MAGMA.
-- =====================================================================

alter type public.payment_method add value if not exists 'direct_debit';

alter table public.treasury_settings
  add column sepa_creditor_id text check (sepa_creditor_id is null or sepa_creditor_id ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{3}[A-Z0-9]{1,28}$'),
  add column sepa_bic         text check (sepa_bic is null or sepa_bic ~ '^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$');
grant update (sepa_creditor_id, sepa_bic) on public.treasury_settings to authenticated;

-- ---------------------------------------------------------------------
-- Mandatos
-- ---------------------------------------------------------------------
create table public.sepa_mandates (
  id                 uuid primary key default gen_random_uuid(),
  club_id            uuid not null,
  player_id          uuid not null,
  debtor_name        text not null check (char_length(btrim(debtor_name)) between 2 and 70),
  iban               text not null check (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$'),
  reference          text not null check (reference ~ '^[A-Za-z0-9+?/:().,'' -]{1,35}$'),
  signed_on          date not null,
  signed_online      boolean not null default false,
  recorded_by        uuid references public.profiles (id) on delete set null,
  status             text not null default 'active' check (status in ('active', 'revoked')),
  revoked_at         timestamptz,
  first_collected_on date,
  created_at         timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  unique (club_id, reference),
  unique (club_id, id),
  check ((status = 'revoked') = (revoked_at is not null))
);
create unique index sepa_mandates_one_active_idx on public.sepa_mandates (player_id) where status = 'active';

create trigger sepa_mandates_prevent_club_change before update of club_id on public.sepa_mandates
  for each row execute function private.prevent_club_change();
create trigger audit_sepa_mandates after insert or update or delete on public.sepa_mandates
  for each row execute function private.audit('full');

alter table public.sepa_mandates enable row level security;
create policy "sepa_mandates: treasury or family read" on public.sepa_mandates
  for select to authenticated
  using (private.has_module(club_id, 'treasury')
         and (private.has_permission(club_id, 'treasury.read.all') or private.is_family_of(player_id)));

-- ---------------------------------------------------------------------
-- Remesas
-- ---------------------------------------------------------------------
create table public.sepa_batches (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs (id) on delete cascade,
  message_id      text not null unique check (char_length(message_id) between 1 and 35),
  collection_date date not null,
  status          text not null default 'generated' check (status in ('generated', 'collected', 'cancelled')),
  collected_on    date,
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (club_id, id)
);
create index sepa_batches_club_idx on public.sepa_batches (club_id, created_at desc);

create table public.sepa_batch_items (
  batch_id     uuid not null,
  club_id      uuid not null,
  charge_id    uuid not null,
  mandate_id   uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  sequence     text not null check (sequence in ('FRST', 'RCUR')),
  status       text not null default 'included' check (status in ('included', 'returned', 'skipped')),
  payment_id   uuid references public.payments (id) on delete set null,
  primary key (batch_id, charge_id),
  foreign key (club_id, batch_id) references public.sepa_batches (club_id, id) on delete cascade,
  foreign key (club_id, charge_id) references public.charges (club_id, id) on delete cascade,
  foreign key (club_id, mandate_id) references public.sepa_mandates (club_id, id) on delete restrict
);
create index sepa_batch_items_charge_idx on public.sepa_batch_items (charge_id);

create trigger sepa_batches_prevent_club_change before update of club_id on public.sepa_batches
  for each row execute function private.prevent_club_change();
create trigger sepa_batch_items_prevent_club_change before update of club_id on public.sepa_batch_items
  for each row execute function private.prevent_club_change();

alter table public.sepa_batches enable row level security;
alter table public.sepa_batch_items enable row level security;
create policy "sepa_batches: treasury read" on public.sepa_batches
  for select to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.read.all'));
create policy "sepa_batch_items: treasury read" on public.sepa_batch_items
  for select to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.read.all'));

revoke all on public.sepa_mandates, public.sepa_batches, public.sepa_batch_items from public, anon, authenticated;
grant select on public.sepa_mandates, public.sepa_batches, public.sepa_batch_items to authenticated;
grant all on public.sepa_mandates, public.sepa_batches, public.sepa_batch_items to service_role;

-- ---------------------------------------------------------------------
-- Funciones: mandatos
-- ---------------------------------------------------------------------
-- A new mandate for a player (replaces the one in force). The family
-- signs it in the app (today, reference made up here); the club records
-- one signed on paper (its date and, if it has one, its reference).
create or replace function public.save_sepa_mandate(
  p_player      uuid,
  p_debtor_name text,
  p_iban        text,
  p_reference   text default null,
  p_signed_on   date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club   uuid;
  v_staff  boolean;
  v_family boolean;
  v_tz     text;
  v_today  date;
  v_ref    text;
  v_id     uuid;
begin
  select p.club_id into v_club from public.players p where p.id = p_player and p.status = 'active';
  if v_club is null or not private.has_module(v_club, 'treasury') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_staff := private.has_permission(v_club, 'treasury.write');
  v_family := private.is_family_of(p_player, true);
  if not (v_staff or v_family) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.treasury_settings s where s.club_id = v_club and s.sepa_creditor_id is not null) then
    raise exception 'the club does not collect by direct debit' using errcode = '22023';
  end if;
  select coalesce(c.timezone, 'Atlantic/Canary') into v_tz from public.clubs c where c.id = v_club;
  v_today := (now() at time zone v_tz)::date;
  if v_staff and nullif(btrim(coalesce(p_reference, '')), '') is not null then
    v_ref := btrim(p_reference);
  else
    v_ref := 'MAGMA-' || to_char(v_today, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  end if;
  if v_staff and p_signed_on is not null and p_signed_on > v_today then
    raise exception 'the signature date cannot be in the future' using errcode = '22023';
  end if;

  update public.sepa_mandates set status = 'revoked', revoked_at = now() where player_id = p_player and status = 'active';
  insert into public.sepa_mandates (club_id, player_id, debtor_name, iban, reference, signed_on, signed_online, recorded_by)
  values (v_club, p_player, btrim(p_debtor_name), upper(replace(p_iban, ' ', '')), v_ref,
          case when v_staff and p_signed_on is not null then p_signed_on else v_today end,
          not v_staff, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.revoke_sepa_mandate(p_mandate uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.sepa_mandates;
begin
  select * into v_m from public.sepa_mandates m where m.id = p_mandate;
  if v_m.id is null or not private.has_module(v_m.club_id, 'treasury')
     or not (private.has_permission(v_m.club_id, 'treasury.write') or private.is_family_of(v_m.player_id, true)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.sepa_mandates set status = 'revoked', revoked_at = now() where id = p_mandate and status = 'active';
end;
$$;

-- ---------------------------------------------------------------------
-- Funciones: remesas
-- ---------------------------------------------------------------------
create or replace function public.create_sepa_batch(p_club uuid, p_collection_date date, p_due_until date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz    text;
  v_today date;
  v_batch uuid;
  v_n     integer;
begin
  if not (private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.write')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.treasury_settings s where s.club_id = p_club and s.sepa_creditor_id is not null and s.iban is not null) then
    raise exception 'set the creditor identifier and the club IBAN first' using errcode = '22023';
  end if;
  select coalesce(c.timezone, 'Atlantic/Canary') into v_tz from public.clubs c where c.id = p_club;
  v_today := (now() at time zone v_tz)::date;
  if p_collection_date < v_today + 2 then
    raise exception 'the collection date must be at least two days ahead' using errcode = '22023';
  end if;

  insert into public.sepa_batches (club_id, message_id, collection_date, created_by)
  values (p_club, 'MAGMA' || to_char(now() at time zone v_tz, 'YYYYMMDDHH24MISS') || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
          p_collection_date, auth.uid())
  returning id into v_batch;

  insert into public.sepa_batch_items (batch_id, club_id, charge_id, mandate_id, amount_cents, sequence)
  select v_batch, p_club, c.id, m.id,
         c.amount_cents - coalesce((select sum(p.amount_cents) from public.payments p where p.charge_id = c.id), 0),
         case when m.first_collected_on is null then 'FRST' else 'RCUR' end
    from public.charges c
    join public.sepa_mandates m on m.player_id = c.player_id and m.status = 'active'
   where c.club_id = p_club
     and c.status in ('pending', 'partially_paid')
     and c.due_on <= p_due_until
     and c.amount_cents > coalesce((select sum(p.amount_cents) from public.payments p where p.charge_id = c.id), 0)
     and not exists (
       select 1 from public.sepa_batch_items i
         join public.sepa_batches b on b.id = i.batch_id
        where i.charge_id = c.id and b.status = 'generated'
     );
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'nothing to collect' using errcode = '22023';
  end if;
  return v_batch;
end;
$$;

create or replace function public.cancel_sepa_batch(p_batch uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select b.club_id into v_club from public.sepa_batches b where b.id = p_batch and b.status = 'generated';
  if v_club is null or not (private.has_module(v_club, 'treasury') and private.has_permission(v_club, 'treasury.write')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.sepa_batches set status = 'cancelled' where id = p_batch;
end;
$$;

-- The bank collected it: every charge still open gets its payment.
create or replace function public.collect_sepa_batch(p_batch uuid, p_on date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b    public.sepa_batches;
  r      record;
  v_open integer;
  v_pay  uuid;
  v_n    integer := 0;
begin
  select * into v_b from public.sepa_batches b where b.id = p_batch and b.status = 'generated';
  if v_b.id is null or not (private.has_module(v_b.club_id, 'treasury') and private.has_permission(v_b.club_id, 'treasury.write')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  for r in
    select i.charge_id, i.mandate_id, i.amount_cents, c.status, c.amount_cents as charge_amount
      from public.sepa_batch_items i
      join public.charges c on c.id = i.charge_id
     where i.batch_id = p_batch and i.status = 'included'
  loop
    select r.charge_amount - coalesce(sum(p.amount_cents), 0) into v_open from public.payments p where p.charge_id = r.charge_id;
    if r.status not in ('pending', 'partially_paid') or v_open < r.amount_cents then
      update public.sepa_batch_items set status = 'skipped' where batch_id = p_batch and charge_id = r.charge_id;
      continue;
    end if;
    insert into public.payments (club_id, charge_id, amount_cents, paid_on, method, reference, recorded_by)
    values (v_b.club_id, r.charge_id, r.amount_cents, coalesce(p_on, v_b.collection_date), 'direct_debit',
            'Remesa ' || v_b.message_id, auth.uid())
    returning id into v_pay;
    update public.sepa_batch_items set payment_id = v_pay where batch_id = p_batch and charge_id = r.charge_id;
    update public.sepa_mandates set first_collected_on = coalesce(first_collected_on, coalesce(p_on, v_b.collection_date)) where id = r.mandate_id;
    v_n := v_n + 1;
  end loop;
  update public.sepa_batches set status = 'collected', collected_on = coalesce(p_on, v_b.collection_date) where id = p_batch;
  return v_n;
end;
$$;

-- A charge came back (the family's bank returned it): its payment goes
-- and the charge is pending again.
create or replace function public.return_sepa_item(p_batch uuid, p_charge uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
  v_pay  uuid;
begin
  select b.club_id into v_club from public.sepa_batches b where b.id = p_batch and b.status = 'collected';
  if v_club is null or not (private.has_module(v_club, 'treasury') and private.has_permission(v_club, 'treasury.write')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select i.payment_id into v_pay from public.sepa_batch_items i where i.batch_id = p_batch and i.charge_id = p_charge and i.status = 'included';
  if not found then
    raise exception 'not in this batch' using errcode = '22023';
  end if;
  update public.sepa_batch_items set status = 'returned', payment_id = null where batch_id = p_batch and charge_id = p_charge;
  if v_pay is not null then
    delete from public.payments where id = v_pay;
  end if;
end;
$$;

revoke execute on function public.save_sepa_mandate(uuid, text, text, text, date) from public, anon;
revoke execute on function public.revoke_sepa_mandate(uuid) from public, anon;
revoke execute on function public.create_sepa_batch(uuid, date, date) from public, anon;
revoke execute on function public.cancel_sepa_batch(uuid) from public, anon;
revoke execute on function public.collect_sepa_batch(uuid, date) from public, anon;
revoke execute on function public.return_sepa_item(uuid, uuid) from public, anon;
grant execute on function public.save_sepa_mandate(uuid, text, text, text, date) to authenticated, service_role;
grant execute on function public.revoke_sepa_mandate(uuid) to authenticated, service_role;
grant execute on function public.create_sepa_batch(uuid, date, date) to authenticated, service_role;
grant execute on function public.cancel_sepa_batch(uuid) to authenticated, service_role;
grant execute on function public.collect_sepa_batch(uuid, date) to authenticated, service_role;
grant execute on function public.return_sepa_item(uuid, uuid) to authenticated, service_role;
