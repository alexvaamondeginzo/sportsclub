-- Pago online de recibos con Stripe Connect.
--
--   * Cada club conecta su propia cuenta de Stripe (cuenta conectada v2,
--     con su panel completo). El dinero va directo al club: el club es el
--     comercio y MAGMA no cobra comisión ni toca el dinero.
--   * club_payment_accounts: la cuenta de cada club y si ya puede cobrar.
--     Solo la escribe el servidor (service role) tras comprobar permisos.
--   * online_payments: cada intento de pago (una sesión de Stripe Checkout).
--     Lo crea el servidor y lo cierra el webhook firmado de Stripe.
--   * record_online_payment(): convierte un pago confirmado en un cobro
--     (payments, método 'online') una sola vez, aunque Stripe repita el aviso.

-- ---------------------------------------------------------------------
-- Cuenta de cada club
-- ---------------------------------------------------------------------
create table public.club_payment_accounts (
  club_id           uuid primary key references public.clubs (id) on delete cascade,
  stripe_account_id text not null unique check (stripe_account_id ~ '^acct_[A-Za-z0-9]{6,64}$'),
  -- From the account's card_payments capability: active, pending, restricted…
  card_payments     text not null default 'pending' check (char_length(card_payments) between 1 and 40),
  checked_at        timestamptz not null default now(),
  created_at        timestamptz not null default now()
);

create trigger club_payment_accounts_prevent_club_change before update of club_id on public.club_payment_accounts
  for each row execute function private.prevent_club_change();

alter table public.club_payment_accounts enable row level security;
create policy "club_payment_accounts: treasury read" on public.club_payment_accounts
  for select to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.read.all'));
revoke all on public.club_payment_accounts from public, anon, authenticated;
grant select on public.club_payment_accounts to authenticated;
grant all on public.club_payment_accounts to service_role;

-- The club decides when families see «Pagar con tarjeta».
alter table public.clubs add column online_payments_enabled boolean not null default false;
grant update (online_payments_enabled) on public.clubs to authenticated;

-- ---------------------------------------------------------------------
-- Intentos de pago
-- ---------------------------------------------------------------------
create table public.online_payments (
  id                uuid primary key default gen_random_uuid(),
  club_id           uuid not null,
  charge_id         uuid not null,
  amount_cents      integer not null check (amount_cents between 50 and 10000000),
  stripe_account_id text not null,
  stripe_session_id text not null unique check (stripe_session_id ~ '^cs_[A-Za-z0-9_]{6,255}$'),
  -- open → paid | failed | expired; paid_on_closed: paid but the charge was waived or cancelled meanwhile (refund from Stripe).
  status            text not null default 'open' check (status in ('open', 'paid', 'failed', 'expired', 'paid_on_closed')),
  payment_intent    text check (payment_intent is null or char_length(payment_intent) <= 255),
  created_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz,
  foreign key (club_id, charge_id) references public.charges (club_id, id) on delete cascade
);
create index online_payments_charge_idx on public.online_payments (charge_id, created_at desc);
create index online_payments_club_idx on public.online_payments (club_id, created_at desc);

create trigger online_payments_prevent_club_change before update of club_id on public.online_payments
  for each row execute function private.prevent_club_change();

alter table public.online_payments enable row level security;
create policy "online_payments: treasury or family read" on public.online_payments
  for select to authenticated
  using (private.has_module(club_id, 'treasury')
         and (private.has_permission(club_id, 'treasury.read.all')
              or exists (select 1 from public.charges c where c.id = charge_id and private.is_family_of(c.player_id))));
revoke all on public.online_payments from public, anon, authenticated;
grant select on public.online_payments to authenticated;
grant all on public.online_payments to service_role;

-- One online payment per Stripe session in the cash book.
create unique index payments_online_reference_idx on public.payments (club_id, reference) where method = 'online';

-- ---------------------------------------------------------------------
-- Pago confirmado por Stripe → cobro del recibo
-- ---------------------------------------------------------------------
-- Called only by the webhook (service role) after verifying Stripe's
-- signature. Idempotent. Returns what happened: recorded, duplicate,
-- unknown, mismatch or charge_closed.
create or replace function public.record_online_payment(p_session text, p_account text, p_amount integer, p_payment_intent text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_op     public.online_payments;
  v_status public.charge_status;
begin
  select * into v_op from public.online_payments where stripe_session_id = p_session for update;
  if not found then
    return 'unknown';
  end if;
  if v_op.stripe_account_id <> p_account or v_op.amount_cents <> p_amount then
    return 'mismatch';
  end if;
  if v_op.status in ('paid', 'paid_on_closed') then
    return 'duplicate';
  end if;

  select status into v_status from public.charges where id = v_op.charge_id for update;
  if v_status in ('waived', 'cancelled') then
    update public.online_payments set status = 'paid_on_closed', paid_at = now(), payment_intent = nullif(p_payment_intent, '') where id = v_op.id;
    return 'charge_closed';
  end if;

  insert into public.payments (club_id, charge_id, amount_cents, paid_on, method, reference, recorded_by)
  values (v_op.club_id, v_op.charge_id, v_op.amount_cents,
          (now() at time zone coalesce((select c.timezone from public.clubs c where c.id = v_op.club_id), 'Europe/Madrid'))::date,
          'online', p_session, v_op.created_by)
  on conflict (club_id, reference) where method = 'online' do nothing;

  update public.online_payments set status = 'paid', paid_at = now(), payment_intent = nullif(p_payment_intent, '') where id = v_op.id;
  return 'recorded';
end;
$$;

revoke execute on function public.record_online_payment(text, text, integer, text) from public, anon, authenticated;
grant execute on function public.record_online_payment(text, text, integer, text) to service_role;
