import assert from 'node:assert/strict';
import test from 'node:test';
import { recommendBundles } from '../src/lib/bundles.js';
import { projectStock } from '../src/lib/stockProjection.js';

const today = '2026-12-08';
const milk = { id: 'milk', name: 'Milk', category: 'Dairy', lead_time_days: 1, price: 12, cost: 6 };
const bread = { id: 'bread', name: 'Bread', category: 'Bakery' };
const tea = { id: 'tea', name: 'Tea', category: 'Tea' };
const snacks = { id: 'snacks', name: 'Chips', category: 'Snacks' };

function batch(product, fields = {}) {
  return {
    id: product.id,
    product_id: product.id,
    product,
    qty: 5,
    price: 12,
    cost: 6,
    discount_pct: 0,
    received_date: today,
    expiry_date: '2026-12-09',
    ...fields,
  };
}

test('stock projection sells earliest expiry first, charges leftovers, and uses the reorder lead time', () => {
  const short = batch(milk, { id: 'short', expiry_date: today });
  const rest = batch(milk, { id: 'rest', qty: 7, cost: 7 });
  const forecast = { product: milk, rate: 4, qty: 12 };
  const input = { today, batches: [rest, short], forecast };
  const baseline = projectStock(input);
  assert.equal(baseline.days.length, 15);
  assert.equal(baseline.nextExpiry, today);
  assert.deepEqual(baseline.days[0], { date: today, stock: 12, wasteCost: 0, revenue: 0 });
  assert.deepEqual(baseline.days[1], { date: today, stock: 7, wasteCost: 6, revenue: 48 });
  assert.equal(baseline.days[2].wasteCost, 27);
  assert.equal(baseline.stockout, '2026-12-10');

  const marked = projectStock({ ...input, markdown: { ...short, discount: 25 } });
  assert.equal(marked.days[1].wasteCost, 0);
  assert.equal(marked.days[1].revenue, 45);
  assert.equal(marked.days[2].wasteCost, 21);
  const reorder = projectStock({ ...input, reorder: true });
  assert.equal(reorder.days[1].stock, 7);
  assert.equal(reorder.days[2].stock, 12);
  assert.equal(reorder.stockout, '2026-12-13');
  assert.equal(rest.qty, 7);
  assert.equal(short.discount_pct, 0);
});

test('a simulated promotion raises demand only on days three through five', () => {
  const input = {
    today,
    batches: [batch(milk, { qty: 100, expiry_date: '2027-01-01' })],
    forecast: { product: milk, rate: 4, qty: 0 },
  };
  const baseline = projectStock(input);
  const promoted = projectStock({ ...input, promotion: true });
  assert.equal(promoted.days[2].stock, baseline.days[2].stock);
  assert.equal(promoted.days[5].stock, baseline.days[5].stock - 3);
  assert.equal(promoted.days[14].revenue, baseline.days[14].revenue + 36);
});

function bundleInputs() {
  const expiring = batch(milk, { price: 10, cost: 9, days: 1, atRisk: 4.2 });
  const lots = [expiring, batch(bread, { price: 10, cost: 10, qty: 3 }), batch(tea), batch(snacks)];
  const suggestions = [
    { product: bread, base: 5 },
    { product: tea, base: 1 },
    { product: snacks, base: 2 },
  ];
  return { batches: lots, sales: [], risks: [expiring], suggestions, today };
}

test('limited history uses category matches and a price floor at actual lot cost', () => {
  const input = bundleInputs();
  const [bundle] = recommendBundles({ ...input, requests: { damaged: 'invalid JSON' } });
  assert.equal(bundle.partner.id, 'bread');
  assert.equal(bundle.useHistory, false);
  assert.equal(bundle.price, 19);
  assert.equal(bundle.cost, 19);
  assert.equal(bundle.regular, 20);
  assert.equal(bundle.units, 3);
  assert.equal(bundle.wasteCost, 27);
  assert.deepEqual(recommendBundles({ ...input, batches: [], suggestions: [] }), []);
  assert.deepEqual(recommendBundles({ ...input, batches: [batch(bread, { cost: 13 })] }), []);
});

test('basket history wins over category heuristics and preserves full cloud transaction timestamps', () => {
  const input = bundleInputs();
  const recorded = [
    ['milk', 'snacks', 'snacks'],
    ['milk', 'snacks'],
    ['milk', 'bread'],
  ];
  const requests = Object.fromEntries(
    recorded.map((items, i) => [
      i,
      JSON.stringify({
        items: items.map((id) => ({ product_id: id })),
      }),
    ]),
  );
  const sales = recorded.flatMap((items, i) =>
    items.map((id) => ({
      product_id: id,
      sold_at: `2026-12-07T08:30:00.12345${i}Z`,
      source: 'manual',
    })),
  );
  for (const history of [{ requests }, { sales }]) {
    const [bundle] = recommendBundles({ ...input, ...history });
    assert.equal(bundle.partner.id, 'snacks');
    assert.equal(bundle.useHistory, true);
    assert.equal(bundle.count, 2);
    assert.equal(bundle.price, 19.8);
  }
});
