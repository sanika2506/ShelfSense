-- Additive migration. Apply after schema.sql on existing and fresh databases.
begin;

create schema if not exists shelfsense_private;

create table if not exists shelfsense_private.signup_limits (
  ip_key text primary key,
  window_until timestamptz not null,
  used integer not null check (used between 1 and 5)
);
create index if not exists signup_limits_expiry on shelfsense_private.signup_limits (window_until);
alter table shelfsense_private.signup_limits enable row level security;

create table if not exists shelfsense_private.shop_onboarding (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  show_intro boolean not null default false,
  samples_enabled boolean not null default false,
  expiry_reviewed boolean not null default false
);
alter table shelfsense_private.shop_onboarding enable row level security;

-- This RPC is only called by the signup function after hashing Vercel's client IP.
create or replace function public.consume_signup_attempt(p_ip_key text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  request_time timestamptz := clock_timestamp();
  expires timestamptz;
begin
  if p_ip_key is null or p_ip_key !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid signup rate key.';
  end if;

  insert into shelfsense_private.signup_limits as limits (ip_key, window_until, used)
    values (p_ip_key, request_time + interval '1 hour', 1)
  on conflict (ip_key) do update set
    window_until = case when limits.window_until <= request_time then excluded.window_until else limits.window_until end,
    used = case when limits.window_until <= request_time then 1 else limits.used + 1 end
  where limits.window_until <= request_time or limits.used < 5;

  if found then
    delete from shelfsense_private.signup_limits where window_until < request_time - interval '1 day';
    return 0;
  end if;
  select window_until into expires from shelfsense_private.signup_limits where ip_key = p_ip_key;
  return greatest(1, ceil(extract(epoch from expires - request_time))::integer);
end;
$$;

create or replace function shelfsense_private.fixture_id(shop_id uuid, kind text, fixture_index integer)
returns uuid
language sql immutable set search_path = ''
as $$
  select md5(shop_id::text || ':shelfsense-starter-v1:' || kind || ':' || fixture_index)::uuid;
$$;

-- The offsets and catalog are the same fixtures used by createDemo in the browser.
create or replace function shelfsense_private.seed_starter(shop_id uuid, today date)
returns void
language plpgsql set search_path = ''
as $$
begin
  insert into public.products (id, owner_id, name, category, cost, price, lead_time_days, aliases, barcode)
  select shelfsense_private.fixture_id(shop_id, 'product', item.idx), shop_id,
    item.name, item.category, item.cost, item.price, item.lead, string_to_array(item.aliases, ','),
    (8901001000000 + item.idx)::text
  from (values
    (0, 'Amul Toned Milk', 'Dairy', 24, 32, 2, 'milk,amul milk,doodh'),
    (1, 'Fresh Curd', 'Dairy', 27, 42, 2, 'curd,dahi,yogurt'),
    (2, 'Whole Wheat Bread', 'Bakery', 29, 48, 2, 'bread,wheat bread,loaf'),
    (3, 'Butter Cookies', 'Bakery', 39, 65, 3, 'cookies,butter cookies,biscuits'),
    (4, 'Masala Potato Chips', 'Snacks', 12, 20, 3, 'chips,potato chips'),
    (5, 'Besan Ladoo', 'Sweets', 92, 150, 2, 'ladoo,laddu,sweets'),
    (6, 'Roasted Dry Fruit Mix', 'Dry fruits', 115, 180, 3, 'dry fruits,dry fruit mix'),
    (7, 'Lemon Soda', 'Cold drinks', 16, 30, 2, 'soda,lemon soda,cold drink'),
    (8, 'Assam Masala Chai', 'Tea', 58, 95, 3, 'tea,chai,masala chai'),
    (9, 'Salted Butter', 'Dairy', 44, 59, 3, 'butter,salted butter'),
    (10, 'Vanilla Ice Cream', 'Ice cream', 26, 45, 3, 'ice cream,vanilla'),
    (11, 'Mineral Water', 'Water', 10, 20, 3, 'water,bottled water'),
    (12, 'Tomato Soup', 'Soups', 31, 52, 3, 'soup,tomato soup'),
    (13, 'Instant Coffee', 'Hot beverages', 91, 129, 4, 'coffee,instant coffee'),
    (14, 'Jeera Khakhra', 'Snacks', 33, 55, 3, 'khakhra,jeera khakhra'),
    (15, 'Kaju Katli', 'Sweets', 160, 240, 4, 'kaju katli,cashew sweets'),
    (16, 'Chocolate Muffin', 'Bakery', 21, 38, 2, 'muffin,chocolate muffin'),
    (17, 'Folding Umbrella', 'Umbrellas', 108, 179, 4, 'umbrella,rain umbrella')
  ) as item(idx, name, category, cost, price, lead, aliases)
  on conflict do nothing;

  insert into public.batches (id, owner_id, product_id, qty, expiry_date, received_date, cost, price)
  select shelfsense_private.fixture_id(shop_id, 'batch', item.idx), shop_id, p.id,
    item.qty, today + item.expires, today - item.received, p.cost, p.price
  from (values (0, 1, 28, 2, 5), (1, 2, 18, 1, 4), (2, 0, 12, 1, 5), (3, 0, 54, 9, 2),
    (4, 3, 22, 3, 6), (5, 4, 35, 24, 7), (6, 5, 4, 7, 3), (7, 7, 9, 16, 5)
  ) as item(idx, product_idx, qty, expires, received)
  join public.products p on p.owner_id = shop_id
    and p.id = shelfsense_private.fixture_id(shop_id, 'product', item.product_idx)
  on conflict do nothing;

  insert into public.sales (id, owner_id, product_id, qty, price, total, sold_at, source)
  select shelfsense_private.fixture_id(shop_id, 'sale', day.idx * 9 + item.idx), shop_id,
    p.id, sold.qty, p.price, sold.qty * p.price,
    (sold.sale_day + make_time(5 + item.idx, 15, 0)) at time zone 'UTC',
    case when (day.idx + item.idx) % 5 = 0 then 'voice' else 'manual' end
  from generate_series(0, 29) as day(idx)
  cross join (values (0, 8), (1, 3), (2, 5), (3, 3), (4, 4), (5, 4), (6, 2), (7, 6), (8, 2)) as item(idx, base)
  join public.products p on p.owner_id = shop_id and p.id = shelfsense_private.fixture_id(shop_id, 'product', item.idx)
  cross join lateral (
    select today + day.idx - 30 as sale_day,
      greatest(1, item.base + (day.idx * (7 + item.idx) + item.idx * 3) % 5 - 2
        + case when extract(dow from today + day.idx - 30) in (0, 6) then 2 else 0 end) as qty
  ) sold
  on conflict do nothing;

  insert into public.events (id, owner_id, name, category, start_date, end_date, multiplier, demo_example)
  select shelfsense_private.fixture_id(shop_id, 'event', idx), shop_id, name, category, starts, ends, multiplier, true
  from (values
    (0, 'Diwali', 'Sweets', today + 1, today + 4, 2.0),
    (1, 'Diwali', 'Dry fruits', today + 1, today + 4, 1.6),
    (2, 'Summer season', 'Water', today, today + 60, 1.25),
    (3, 'Christmas', 'Bakery', make_date(extract(year from today)::integer + (extract(month from today) = 12 and extract(day from today) > 25)::integer, 12, 25),
      make_date(extract(year from today)::integer + (extract(month from today) = 12 and extract(day from today) > 25)::integer, 12, 25), 1.5)
  ) as item(idx, name, category, starts, ends, multiplier)
  on conflict do nothing;
end;
$$;

create or replace function shelfsense_private.remove_starter(shop_id uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.sales where owner_id = shop_id and id in
    (select shelfsense_private.fixture_id(shop_id, 'sale', n) from generate_series(0, 269) as n);
  delete from public.batches where owner_id = shop_id and id in
    (select shelfsense_private.fixture_id(shop_id, 'batch', n) from generate_series(0, 7) as n);
  delete from public.events where owner_id = shop_id and id in
    (select shelfsense_private.fixture_id(shop_id, 'event', n) from generate_series(0, 3) as n);

  -- Keep any seeded product that the owner now uses for non-sample records.
  delete from public.products p where p.owner_id = shop_id and p.id in
    (select shelfsense_private.fixture_id(shop_id, 'product', n) from generate_series(0, 17) as n)
    and not exists (select 1 from public.batches b where b.owner_id = shop_id and b.product_id = p.id)
    and not exists (select 1 from public.sales s where s.owner_id = shop_id and s.product_id = p.id)
    and not exists (select 1 from public.actions a where a.owner_id = shop_id and a.product_id = p.id);
end;
$$;

create or replace function public.setup_shop(p_action text default 'initialize')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  shop_id uuid := auth.uid();
  today date := (now() at time zone 'Asia/Kolkata')::date;
  new_shop boolean;
  setup shelfsense_private.shop_onboarding%rowtype;
begin
  if shop_id is null then raise exception 'Sign in to set up your shop.'; end if;
  if p_action is null or p_action not in ('initialize', 'keep_samples', 'start_fresh', 'reset_samples', 'review_expiry') then
    raise exception 'Invalid shop setup action.';
  end if;

  new_shop := not exists (select 1 from public.products where owner_id = shop_id)
    and not exists (select 1 from public.events where owner_id = shop_id);
  insert into shelfsense_private.shop_onboarding (owner_id, show_intro, samples_enabled)
    values (shop_id, new_shop, new_shop) on conflict do nothing;
  if found and new_shop then
    perform shelfsense_private.seed_starter(shop_id, today);
  end if;
  select * into setup from shelfsense_private.shop_onboarding where owner_id = shop_id for update;

  if p_action in ('start_fresh', 'reset_samples') then
    perform shelfsense_private.remove_starter(shop_id);
    setup.samples_enabled := p_action = 'reset_samples';
    if setup.samples_enabled then perform shelfsense_private.seed_starter(shop_id, today); end if;
  end if;
  if p_action in ('keep_samples', 'start_fresh', 'reset_samples') then setup.show_intro := false; end if;
  if p_action = 'review_expiry' then setup.expiry_reviewed := true; end if;
  if p_action <> 'initialize' then
    update shelfsense_private.shop_onboarding set show_intro = setup.show_intro,
      samples_enabled = setup.samples_enabled, expiry_reviewed = setup.expiry_reviewed
      where owner_id = shop_id;
  end if;

  return jsonb_build_object(
    'show_intro', setup.show_intro,
    'samples_enabled', setup.samples_enabled,
    'expiry_reviewed', setup.expiry_reviewed,
    'product_added', exists (select 1 from public.products where owner_id = shop_id and id not in
      (select shelfsense_private.fixture_id(shop_id, 'product', n) from generate_series(0, 17) as n)),
    'sale_recorded', exists (select 1 from public.sales where owner_id = shop_id and id not in
      (select shelfsense_private.fixture_id(shop_id, 'sale', n) from generate_series(0, 269) as n))
  );
end;
$$;

revoke all on schema shelfsense_private from public, anon, authenticated;
revoke execute on function public.consume_signup_attempt(text) from public, anon, authenticated;
revoke execute on function public.setup_shop(text) from public, anon;
grant execute on function public.consume_signup_attempt(text) to service_role;
grant execute on function public.setup_shop(text) to authenticated;

commit;
