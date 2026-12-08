begin;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  aliases text[] not null default '{}',
  barcode text,
  category text not null,
  cost numeric(12,2) not null check (cost >= 0),
  price numeric(12,2) not null check (price > 0),
  lead_time_days integer not null default 2 check (lead_time_days between 1 and 90),
  unique (owner_id, id),
  unique (owner_id, barcode)
);
create unique index if not exists products_owner_name on public.products (owner_id, lower(trim(name)));

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null,
  qty integer not null check (qty >= 0),
  expiry_date date not null,
  received_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  cost numeric(12,2) not null check (cost >= 0),
  price numeric(12,2) not null check (price > 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  check (received_date <= expiry_date),
  unique (owner_id, product_id, id),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
);
create index if not exists batches_fefo on public.batches (owner_id, product_id, expiry_date, received_date, id) where qty > 0;

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null,
  qty integer not null check (qty > 0),
  price numeric(12,2) not null check (price >= 0),
  total numeric(16,2) not null check (total >= 0),
  sold_at timestamptz not null default now(),
  source text not null check (source in ('manual', 'voice')),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
);
create index if not exists sales_by_date on public.sales (owner_id, sold_at desc);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  category text not null,
  multiplier numeric(5,2) not null check (multiplier between 1 and 99),
  demo_example boolean not null default false
);

create table if not exists public.actions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type = 'markdown'),
  product_id uuid not null,
  batch_id uuid,
  detail jsonb not null,
  status text not null default 'applied' check (status = 'applied'),
  created_at timestamptz not null default now(),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
);

create table if not exists public.shop_settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180)
);

create table if not exists public.sale_requests (
  owner_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  items jsonb not null,
  source text not null,
  primary key (owner_id, request_id)
);

do $$
declare table_name text;
begin
  foreach table_name in array array['products', 'batches', 'sales', 'events', 'actions', 'shop_settings', 'sale_requests']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant all on public.%I to service_role', table_name);
    execute format('drop policy if exists own_rows on public.%I', table_name);
    if table_name not in ('sales', 'actions', 'sale_requests') then
      execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
      execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', table_name);
    elsif table_name <> 'sale_requests' then
      execute format('grant select on public.%I to authenticated', table_name);
      execute format('create policy own_rows on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', table_name);
    end if;
  end loop;
end $$;

create or replace function public.log_sales(p_items jsonb, p_source text, p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  shop_id uuid := auth.uid();
  today date := (now() at time zone 'Asia/Kolkata')::date;
  line record;
  lot record;
  product_name text;
  remaining integer;
  taken integer;
  subtotal numeric;
begin
  if shop_id is null then raise exception 'Sign in to record sales.'; end if;
  if p_source is null or p_source not in ('manual', 'voice') or p_request_id is null
    or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid sale request.';
  end if;
  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'A sale must contain between 1 and 50 items.';
  end if;

  insert into public.sale_requests (owner_id, request_id, items, source)
    values (shop_id, p_request_id, p_items, p_source) on conflict do nothing;
  if not found then
    if exists (select 1 from public.sale_requests where owner_id = shop_id
      and request_id = p_request_id and items = p_items and source = p_source) then
      return;
    end if;
    raise exception 'This sale request already exists with different items.';
  end if;

  -- Acquiring product locks in a consistent order also serializes sales across batches.
  for line in
    select item.product_id, item.qty
    from rows from (jsonb_to_recordset(p_items) as (product_id uuid, qty integer))
      with ordinality as item(product_id, qty, line_number)
    order by item.product_id, item.line_number
  loop
    if line.qty is null or line.qty not between 1 and 100000 then
      raise exception 'Enter a quantity between 1 and 100,000.';
    end if;
    select name into product_name from public.products
      where id = line.product_id and owner_id = shop_id for no key update;
    if not found then raise exception 'Choose a product from your shop.'; end if;

    remaining := line.qty;
    subtotal := 0;
    for lot in
      select id, qty, price, discount_pct from public.batches
      where owner_id = shop_id and product_id = line.product_id and expiry_date >= today and qty > 0
      order by expiry_date, received_date, id for update
    loop
      taken := least(remaining, lot.qty);
      update public.batches set qty = qty - taken where id = lot.id and owner_id = shop_id;
      subtotal := subtotal + taken * round(lot.price * (1 - lot.discount_pct / 100), 2);
      remaining := remaining - taken;
      exit when remaining = 0;
    end loop;
    if remaining > 0 then
      raise exception 'Only % sellable units of % are available.', line.qty - remaining, product_name;
    end if;

    insert into public.sales (owner_id, product_id, qty, price, total, source)
      values (shop_id, line.product_id, line.qty, round(subtotal / line.qty, 2), subtotal, p_source);
  end loop;
end;
$$;

create or replace function public.apply_markdown(p_batch_id uuid, p_discount numeric, p_expected_discount numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  shop_id uuid := auth.uid();
  lot public.batches%rowtype;
begin
  if shop_id is null then raise exception 'Sign in to change prices.'; end if;
  if p_discount is null or p_discount not between 0 and 100 then raise exception 'Invalid discount.'; end if;

  select * into lot from public.batches
    where id = p_batch_id and owner_id = shop_id and qty > 0
      and expiry_date >= (now() at time zone 'Asia/Kolkata')::date for update;
  if not found then raise exception 'This batch no longer has sellable stock.'; end if;
  if lot.discount_pct = p_discount then return; end if;
  if lot.discount_pct is distinct from p_expected_discount then
    raise exception 'The batch discount changed. Refresh and try again.';
  end if;

  update public.batches set discount_pct = p_discount where id = lot.id and owner_id = shop_id;
  insert into public.actions (owner_id, type, product_id, batch_id, detail)
    values (shop_id, 'markdown', lot.product_id, lot.id, jsonb_build_object(
      'qty', lot.qty, 'previous_discount_pct', lot.discount_pct, 'discount_pct', p_discount));
end;
$$;

revoke all on function public.log_sales(jsonb, text, uuid) from public, anon, authenticated;
revoke all on function public.apply_markdown(uuid, numeric, numeric) from public, anon, authenticated;
grant execute on function public.log_sales(jsonb, text, uuid) to authenticated;
grant execute on function public.apply_markdown(uuid, numeric, numeric) to authenticated;

commit;
