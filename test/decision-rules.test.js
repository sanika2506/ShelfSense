import assert from 'node:assert/strict';
import test from 'node:test';
import { batchRisks } from '../src/lib/risk.js';
import { dailyRates, reorderSuggestions } from '../src/lib/forecast.js';
import { shopHealth } from '../src/lib/shopHealth.js';
import { dailyRevenueSeries } from '../src/lib/salesSummary.js';
import { isShopDate, validateInventoryRow, validSaleItems } from '../src/lib/shopInput.js';

test('daily revenue counts seven complete dates in shop time', () => {
  const totals = dailyRevenueSeries(
    [
      { sold_at: '2026-11-30T18:29:00Z', total: 100 },
      { sold_at: '2026-11-30T18:30:00Z', total: '50.25' },
      { sold_at: '2026-12-07T18:00:00Z', total: 29.75 },
      { sold_at: '2026-12-07T18:30:00Z', total: 100 },
    ],
    '2026-12-08',
  );
  assert.equal(totals.length, 7);
  assert.deepEqual(totals[0], { date: '2026-12-01', revenue: 50.25 });
  assert.deepEqual(totals.at(-1), { date: '2026-12-07', revenue: 29.75 });
});

test('forecast weights complete weekend days and skips invalid or out-of-window records', () => {
  const today = '2026-12-08';
  const sales = [
    { product_id: 'milk', sold_at: '2026-12-05T12:00:00+05:30', qty: 12 },
    { product_id: 'bread', sold_at: '2026-12-07T12:00:00+05:30', qty: 15 },
    { product_id: 'milk', sold_at: '2026-12-08T12:00:00+05:30', qty: 200 },
    { product_id: 'bread', sold_at: '2026-11-20T12:00:00+05:30', qty: 200 },
    { product_id: 'milk', sold_at: 'bogus', qty: 200 },
    { product_id: 'bread', sold_at: '2026-12-06T12:00:00+05:30', qty: -2 },
    null,
  ];
  assert.deepEqual(
    [...dailyRates(sales, today)],
    [
      ['milk', 1],
      ['bread', 1],
    ],
  );

  const milk = { id: 'milk', name: 'Milk', category: 'Dairy', lead_time_days: 2 };
  const [result] = reorderSuggestions(
    [milk],
    [
      { product_id: 'milk', qty: 100, expiry_date: '2026-12-07' },
      { product_id: 'milk', qty: 1, expiry_date: '2026-12-08' },
    ],
    dailyRates(sales, today),
    [],
    null,
    today,
  );
  assert.equal(result.stock, 1);
  assert.equal(result.qty, 3);
  assert.deepEqual(reorderSuggestions([], [], new Map(), [], null, today), []);
});

test('expiry rules distinguish exact risk boundaries and cap markdowns', () => {
  const today = '2026-12-08';
  const rates = new Map([
    ['green', 9],
    ['amber-start', 8],
    ['amber-end', 5],
    ['red', 4],
    ['cap', 0],
  ]);
  const products = [...rates.keys()].map((id) => ({ id }));
  const batches = products.map(({ id }) => ({
    id,
    product_id: id,
    qty: 10,
    received_date: today,
    expiry_date: '2026-12-09',
  }));
  const risks = new Map(batchRisks(batches, products, rates, today).map((risk) => [risk.id, risk]));
  assert.deepEqual(
    [...rates.keys()].map((id) => risks.get(id).level),
    ['green', 'amber', 'amber', 'red', 'red'],
  );
  assert.deepEqual(
    [...rates.keys()].map((id) => risks.get(id).discount),
    [5, 10, 25, 30, 40],
  );
  assert.deepEqual(
    ['rate', 'alreadyProjected', 'projected', 'atRisk'].map((field) => risks.get('amber-end')[field]),
    [5, 0, 5, 5],
  );
});

test('shop health handles empty inventory and counts shortages only for measured demand', () => {
  const shop = { products: [{}, {}, {}] };
  assert.equal(shopHealth(null, [], []), null);
  assert.equal(shopHealth({ products: [] }, [], []), null);
  assert.equal(shopHealth(shop, [], []), 100);
  assert.equal(
    shopHealth(
      shop,
      [{ qty: 20, atRisk: 8 }],
      [
        { base: 2, qty: 4 },
        { base: 3, qty: 0 },
        { base: 0, qty: 8 },
      ],
    ),
    55,
  );
});

test('inventory validation checks real dates and rejects invalid stock and barcode values', () => {
  const product = { name: '  Bread  ', cost: 12, price: 20, barcode: ' 8901234567890 ', lead_time_days: 2 };
  const batch = { cost: 12, price: 20, qty: 3, received_date: '2026-12-08', expiry_date: '2026-12-09' };
  assert.equal(validateInventoryRow('products', product).name, 'Bread');
  assert.equal(validateInventoryRow('products', product).barcode, '8901234567890');
  assert.throws(() => validateInventoryRow('products', { ...product, name: ' ' }), /name/);
  assert.throws(() => validateInventoryRow('products', { ...product, barcode: 'AB\nCD' }), /barcode/);
  assert.throws(() => validateInventoryRow('products', { ...product, price: 1e20 }), /price/);
  assert.equal(isShopDate('2024-02-29'), true);
  assert.equal(isShopDate('2026-02-29'), false);
  assert.equal(isShopDate('2026-12-08T14:30:00'), false);
  assert.throws(() => validateInventoryRow('batches', { ...batch, expiry_date: '2026-12-07' }), /dates/);
  assert.throws(() => validateInventoryRow('batches', { ...batch, qty: 1.25 }), /stock quantity/);
  assert.equal(validateInventoryRow('batches', { ...batch, id: 'batch', qty: 0 }).qty, 0);
});

test('sale boundary rejects empty, negative, zero, decimal and extreme quantities', () => {
  assert.equal(validSaleItems([{ product_id: 'bread', qty: 2 }]), true);
  for (const qty of [-1, 0, 2.5, 100_001, Infinity, '2']) {
    assert.equal(validSaleItems([{ product_id: 'bread', qty }]), false);
  }
  assert.equal(validSaleItems([{ product_id: ' ', qty: 2 }]), false);
  assert.equal(validSaleItems([]), false);
  assert.equal(validSaleItems(null), false);
});
