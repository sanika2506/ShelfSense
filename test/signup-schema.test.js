import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createDemo } from '../src/lib/demo.js';

test('signup rate limits and starter shops are isolated, repeatable, and preserve owner data', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const owner = '10000000-0000-4000-a000-000000000001';
  const second = '10000000-0000-4000-a000-000000000002';
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    insert into auth.users values ('${owner}'), ('${second}');
  `);
  for (const file of ['schema.sql', 'signup.sql']) {
    await db.exec(await readFile(new URL(`../supabase/${file}`, import.meta.url), 'utf8'));
  }

  const value = async (query, args = []) => (await db.query(query, args)).rows[0].value;
  const use = async (id) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  const setup = (action = 'initialize') => value('select setup_shop($1) as value', [action]);
  const rate = (key = 'a'.repeat(64)) => value('select consume_signup_attempt($1) as value', [key]);

  await db.exec('set role service_role');
  for (let attempt = 0; attempt < 5; attempt++) assert.equal(await rate(), 0);
  assert((await rate()) >= 3599);
  assert.equal(await rate('b'.repeat(64)), 0);
  await db.exec('reset role');
  await db.exec("update shelfsense_private.signup_limits set window_until = now() - interval '1 second'");
  await db.exec('set role service_role');
  assert.equal(await rate(), 0);

  await db.exec('set role authenticated');
  await use(owner);
  await assert.rejects(rate(), /permission denied/);
  await assert.rejects(db.query('select * from shelfsense_private.shop_onboarding'), /permission denied/);
  assert.deepEqual(await setup(), {
    show_intro: true, samples_enabled: true, product_added: false, sale_recorded: false, expiry_reviewed: false,
  });
  const count = (table) => value(`select count(*)::integer as value from ${table}`);
  assert.equal(await count('products'), 18);
  assert.equal(await count('batches'), 8);
  assert.equal(await count('sales'), 270);
  const today = await value("select (now() at time zone 'Asia/Kolkata')::date::text as value");
  const data = createDemo(today);
  const { rows: totals } = await db.query('select sum(qty)::integer as qty, sum(total)::float8 as total from sales');
  assert.deepEqual(totals, [{
    qty: data.sales.reduce((sum, item) => sum + item.qty, 0),
    total: data.sales.reduce((sum, item) => sum + item.total, 0),
  }]);
  await setup();
  assert.equal(await count('sales'), 270);
  assert.equal((await setup('keep_samples')).show_intro, false);

  const milk = await value("select id as value from products where name = 'Amul Toned Milk'");
  await db.query("select log_sales($1::jsonb, 'manual', gen_random_uuid())", [JSON.stringify([{ product_id: milk, qty: 1 }])]);
  await db.exec("insert into products(name, category, cost, price) values ('Owner item', 'Other', 11, 16)");
  assert.equal((await setup('review_expiry')).expiry_reviewed, true);
  const fresh = await setup('start_fresh');
  assert.equal(fresh.product_added, true);
  assert.equal(fresh.sale_recorded, true);
  assert.equal(fresh.samples_enabled, false);
  assert.equal(await count('products'), 2);
  assert.equal(await count('sales'), 1);
  await setup();
  assert.equal(await count('sales'), 1);
  await setup('reset_samples');
  assert.equal(await count('sales'), 271);
  assert.equal(await count('products'), 19);

  await use(second);
  assert.equal(await count('products'), 0);
  await setup();
  assert.equal(await count('products'), 18);
  assert.equal(await value('select count(*)::int as value from products where id = $1', [milk]), 0);
  assert.equal(await value("with changed as (update products set name = 'Foreign' where id = $1 returning 1) select count(*)::int as value from changed", [milk]), 0);
  await setup('start_fresh');
  assert.equal(await count('products'), 0);
  await use(owner);
  assert.equal(await count('products'), 19);
  assert.equal(await count('sales'), 271);
});
