-- =====================================================================
-- Equipaciones y tienda del club.
--   * shop_products: prendas a la venta (precio, tallas, si se puede
--     personalizar con nombre y dorsal). Las gestiona quien lleva los
--     pagos; las ve todo el club.
--   * shop_orders: cada pedido es de un jugador, una prenda, una talla y
--     una cantidad, y crea un recibo como cualquier otro (se paga en
--     efectivo, por transferencia o con tarjeta online).
--   * Piden la familia (tutores que gestionan al jugador), el propio
--     jugador con cuenta o quien lleva los pagos. El estado (pedido →
--     encargado → entregado) lo cambia quien lleva los pagos.
--   * Cancelar anula el recibo, solo si no se ha pagado nada.
-- Requiere el módulo de pagos.
-- =====================================================================

create table public.shop_products (
  id                  uuid primary key default gen_random_uuid(),
  club_id             uuid not null references public.clubs (id) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 80),
  description         text check (description is null or char_length(description) <= 400),
  price_cents         integer not null check (price_cents between 1 and 100000),
  sizes               text[] not null default '{}' check (cardinality(sizes) <= 30),
  personalization     boolean not null default false,
  active              boolean not null default true,
  created_at          timestamptz not null default now(),
  unique (club_id, name),
  unique (club_id, id)
);

create table public.shop_orders (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null,
  player_id        uuid not null,
  product_id       uuid not null,
  size             text check (size is null or char_length(size) between 1 and 12),
  quantity         integer not null default 1 check (quantity between 1 and 10),
  personalization  text check (personalization is null or char_length(personalization) between 1 and 40),
  unit_price_cents integer not null check (unit_price_cents > 0),
  status           text not null default 'ordered' check (status in ('ordered', 'with_supplier', 'delivered', 'cancelled')),
  charge_id        uuid,
  ordered_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, product_id) references public.shop_products (club_id, id) on delete restrict,
  foreign key (club_id, charge_id) references public.charges (club_id, id) on delete set null (charge_id)
);
create index shop_orders_club_idx on public.shop_orders (club_id, status, created_at desc);
create index shop_orders_player_idx on public.shop_orders (player_id);

create trigger shop_products_prevent_club_change before update of club_id on public.shop_products
  for each row execute function private.prevent_club_change();
create trigger shop_orders_prevent_club_change before update of club_id on public.shop_orders
  for each row execute function private.prevent_club_change();
create trigger shop_orders_updated_at before update on public.shop_orders
  for each row execute function private.set_updated_at();

alter table public.shop_products enable row level security;
alter table public.shop_orders enable row level security;

create policy "shop_products: members read" on public.shop_products
  for select to authenticated
  using (private.has_module(club_id, 'treasury') and private.is_member(club_id));
create policy "shop_products: treasury write" on public.shop_products
  for all to authenticated
  using (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'))
  with check (private.has_module(club_id, 'treasury') and private.has_permission(club_id, 'treasury.write'));
create policy "shop_orders: treasury or family read" on public.shop_orders
  for select to authenticated
  using (private.has_module(club_id, 'treasury')
         and (private.has_permission(club_id, 'treasury.read.all') or private.is_family_of(player_id)));

revoke all on public.shop_products, public.shop_orders from public, anon, authenticated;
grant select, insert, update, delete on public.shop_products to authenticated;
grant select on public.shop_orders to authenticated;
grant all on public.shop_products, public.shop_orders to service_role;

-- ---------------------------------------------------------------------
-- Pedir
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_player          uuid,
  p_product         uuid,
  p_size            text default null,
  p_quantity        integer default 1,
  p_personalization text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.shop_products;
  v_player  public.players;
  v_size    text := nullif(btrim(coalesce(p_size, '')), '');
  v_text    text := nullif(btrim(coalesce(p_personalization, '')), '');
  v_tz      text;
  v_charge  uuid;
  v_order   uuid;
begin
  select * into v_product from public.shop_products sp where sp.id = p_product;
  select * into v_player from public.players pl where pl.id = p_player;
  if v_product.id is null or v_player.id is null or v_player.club_id <> v_product.club_id
     or not private.has_module(v_product.club_id, 'treasury')
     or not (private.has_permission(v_product.club_id, 'treasury.write') or private.is_family_of(p_player, true)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not v_product.active or v_player.status <> 'active' then
    raise exception 'this item is not on sale' using errcode = '22023';
  end if;
  if cardinality(v_product.sizes) > 0 and (v_size is null or not v_size = any (v_product.sizes)) then
    raise exception 'choose a size' using errcode = '22023';
  end if;
  if cardinality(v_product.sizes) = 0 then
    v_size := null;
  end if;
  if not v_product.personalization then
    v_text := null;
  end if;
  if coalesce(p_quantity, 0) not between 1 and 10 then
    raise exception 'quantity between 1 and 10' using errcode = '22023';
  end if;

  select coalesce(c.timezone, 'Atlantic/Canary') into v_tz from public.clubs c where c.id = v_product.club_id;
  insert into public.charges (club_id, player_id, kind, description, amount_cents, due_on, created_by)
  values (v_product.club_id, p_player, 'one_off',
          left(v_product.name
               || case when v_size is not null then ' · talla ' || v_size else '' end
               || case when p_quantity > 1 then ' · ' || p_quantity || ' uds.' else '' end, 160),
          v_product.price_cents * p_quantity,
          (now() at time zone v_tz)::date + 7,
          auth.uid())
  returning id into v_charge;

  insert into public.shop_orders (club_id, player_id, product_id, size, quantity, personalization, unit_price_cents, charge_id, ordered_by)
  values (v_product.club_id, p_player, p_product, v_size, p_quantity, v_text, v_product.price_cents, v_charge, auth.uid())
  returning id into v_order;
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------
-- Estado y cancelación
-- ---------------------------------------------------------------------
-- Staff move an order along; cancelling (staff, or the family while it
-- has not gone to the supplier) cancels its charge if nothing was paid.
create or replace function public.set_order_status(p_order uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.shop_orders;
  v_staff boolean;
  v_paid  integer;
begin
  select * into v_order from public.shop_orders o where o.id = p_order;
  if v_order.id is null or not private.has_module(v_order.club_id, 'treasury') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_staff := private.has_permission(v_order.club_id, 'treasury.write');
  if not v_staff and not (p_status = 'cancelled' and v_order.status = 'ordered' and private.is_family_of(v_order.player_id, true)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('ordered', 'with_supplier', 'delivered', 'cancelled') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'this order is cancelled' using errcode = '22023';
  end if;
  if p_status = 'cancelled' and v_order.charge_id is not null then
    select coalesce(sum(p.amount_cents), 0)::integer into v_paid from public.payments p where p.charge_id = v_order.charge_id;
    if v_paid > 0 then
      raise exception 'this order has payments' using errcode = '22023';
    end if;
    update public.charges set status = 'cancelled', voided_reason = 'Pedido cancelado'
     where id = v_order.charge_id and status in ('pending', 'partially_paid');
  end if;
  update public.shop_orders set status = p_status where id = p_order;
end;
$$;

-- What to ask the supplier: active orders grouped by item, size and
-- personalization (staff only).
create or replace function public.shop_supplier_list(p_club uuid)
returns table (product_id uuid, product_name text, size text, personalization text, quantity bigint, orders bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_module(p_club, 'treasury') and private.has_permission(p_club, 'treasury.read.all')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select sp.id, sp.name, o.size, o.personalization, sum(o.quantity), count(*)
      from public.shop_orders o
      join public.shop_products sp on sp.id = o.product_id
     where o.club_id = p_club and o.status = 'ordered'
     group by sp.id, sp.name, o.size, o.personalization
     order by sp.name, o.size nulls first, o.personalization nulls first;
end;
$$;

revoke execute on function public.place_order(uuid, uuid, text, integer, text) from public, anon;
revoke execute on function public.set_order_status(uuid, text) from public, anon;
revoke execute on function public.shop_supplier_list(uuid) from public, anon;
grant execute on function public.place_order(uuid, uuid, text, integer, text) to authenticated, service_role;
grant execute on function public.set_order_status(uuid, text) to authenticated, service_role;
grant execute on function public.shop_supplier_list(uuid) to authenticated, service_role;
