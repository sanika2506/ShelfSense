import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('Postgres isolates shops and atomically records FEFO sales and markdowns', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const owner = '10000000-0000-4000-a000-000000000001';
  const other = '10000000-0000-4000-a000-000000000002';
  const milk = '20000000-0000-4000-a000-000000000001';
  const bread = '20000000-0000-4000-a000-000000000002';
  const earliest = '30000000-0000-4000-a000-000000000001';
  const later = '30000000-0000-4000-a000-000000000002';
  const expired = '30000000-0000-4000-a000-000000000003';
  const breadLot = '30000000-0000-4000-a000-000000000004';
  const request = '40000000-0000-4000-a000-000000000001';
  const otherRequest = '40000000-0000-4000-a000-000000000002';
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users values ('${owner}'), ('${other}');
  `);
  await db.exec(await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${owner}', false);`);
  await db.exec(`
    insert into products (id, name, category, cost, price) values
      ('${milk}', 'Milk', 'Dairy', 20, 30),
      ('${bread}', 'Bread', 'Bakery', 20, 30);
    insert into batches (id, product_id, qty, expiry_date, received_date, cost, price) values
      ('${earliest}', '${milk}', 5, current_date + 1, current_date - 2, 20, 30),
      ('${later}', '${milk}', 7, current_date + 8, current_date - 1, 20, 30),
      ('${expired}', '${milk}', 4, current_date - 2, current_date - 3, 20, 30),
      ('${breadLot}', '${bread}', 2, current_date + 1, current_date - 1, 20, 30);
  `);
  const stock = async () =>
    (await db.query('select qty from batches order by id')).rows.map(({ qty }) => qty);
  const log = (items, requestId) =>
    db.query("select log_sales($1::jsonb, 'voice', $2)", [JSON.stringify(items), requestId]);
  const items = [
    { product_id: milk, qty: 2 },
    { product_id: bread, qty: 1 },
  ];
  await db.query('select apply_markdown($1, 20, 0)', [earliest]);
  await db.query('select apply_markdown($1, 20, 0)', [earliest]);
  assert.equal((await db.query('select * from actions')).rows.length, 1);
  await log(items, request);
  await log(items, request);
  assert.deepEqual(await stock(), [3, 7, 4, 1]);
  assert.deepEqual((await db.query('select qty, total from sales order by qty desc')).rows, [
    { qty: 2, total: '48.00' },
    { qty: 1, total: '30.00' },
  ]);
  await assert.rejects(
    log(
      [
        { product_id: milk, qty: 2 },
        { product_id: bread, qty: 4 },
      ],
      otherRequest,
    ),
    /Only 1 sellable units/,
  );
  assert.deepEqual(await stock(), [3, 7, 4, 1]);
  await assert.rejects(
    db.exec(
      `insert into sales (product_id, qty, price, total, source) values ('${milk}', 1, 1, 1, 'manual')`,
    ),
    /permission denied/,
  );
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [other]);
  assert.deepEqual(await stock(), []);
  assert.deepEqual((await db.query('select id from products')).rows, []);
  assert.deepEqual((await db.query('select id from sales')).rows, []);
  assert.deepEqual((await db.query('select id from actions')).rows, []);
  await assert.rejects(log(items, otherRequest), /Choose a product from your shop/);
  await assert.rejects(
    db.query('select apply_markdown($1, 25, 20)', [earliest]),
    /no longer has sellable stock/,
  );
});
