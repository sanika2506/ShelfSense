import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/dates.js';
import { createDemo } from '../src/lib/demo.js';
import { eventBoost } from '../src/lib/events.js';
import { dailyRates, reorderSuggestions } from '../src/lib/forecast.js';
import { batchRisks, breakEvenDiscount, salePrice } from '../src/lib/risk.js';
import { recordDemoSale, saveDemoRow } from '../src/lib/store.js';
import { parseVoice } from '../src/lib/voiceParser.js';
import { fetchWeather, weatherBoost } from '../src/lib/weather.js';

const today = '2026-12-08';

test('voice recognition text parses quantities without conjunctions and recognizes aliases', () => {
  const { products } = createDemo(today);
  const tuples = (text) => parseVoice(text, products).map(({ product_id, qty }) => [product_id, qty]);
  assert.deepEqual(tuples('sold two milk one bread'), [['product-0', 2], ['product-2', 1]]);
  assert.deepEqual(tuples('sold 2 milk'), [['product-0', 2]]);
  assert.deepEqual(tuples('3 bread and 1 butter'), [['product-2', 3], ['product-9', 1]]);
  assert.deepEqual(tuples('one curd'), [['product-1', 1]]);
  assert.deepEqual(tuples('two doodh, one bred'), [['product-0', 2], ['product-2', 1]]);
  assert.deepEqual(tuples('two unknown'), [['', 2]]);
  assert.deepEqual(tuples('zero milk'), [['product-0', 0]]);
  assert.equal(parseVoice('one curd', [{ id: 'a', name: 'Curd' }, { id: 'b', name: 'Curd' }])[0].product_id, '');
});

test('demo sale deducts earliest expiry first and retries do not double log', () => {
  const demo = createDemo(today);
  const items = parseVoice('sold two milk one bread', demo.products);
  recordDemoSale(demo, items, 'voice', 'request-1', today);
  assert.equal(demo.batches.find((batch) => batch.id === 'batch-2').qty, 10);
  assert.equal(demo.batches.find((batch) => batch.id === 'batch-3').qty, 54);
  assert.equal(demo.batches.find((batch) => batch.id === 'batch-1').qty, 17);
  assert.deepEqual(demo.sales.slice(0, 2).map(({ qty, source }) => [qty, source]), [[2, 'voice'], [1, 'voice']]);
  const after = structuredClone(demo);
  recordDemoSale(demo, items, 'voice', 'request-1', today);
  assert.deepEqual(demo, after);
  assert.throws(() => recordDemoSale(demo, [...items, { product_id: 'product-0', qty: 1000 }], 'voice', 'request-2', today), /sellable units/);
  assert.deepEqual(demo, after);
});

test('new demo batches start at full price and can be sold', () => {
  const data = createDemo(today);
  saveDemoRow(data, 'batches', {
    product_id: 'product-9', qty: 5, cost: 20, price: 35, received_date: today, expiry_date: addDays(today, 3),
  });
  const batch = data.batches.at(-1);
  assert.equal(salePrice(batch), 35);
  recordDemoSale(data, [{ product_id: 'product-9', qty: 2 }], 'manual', 'new-batch', today);
  assert.equal(data.batches.at(-1).qty, 3);
  assert.equal(data.sales[0].total, 70);
});

test('overlapping event demand is capped and doubles a zero-stock recommendation', () => {
  const product = { id: 'sweets', name: 'Ladoo', category: 'Sweets', lead_time_days: 2 };
  const event = { name: 'Diwali', category: 'Sweets', start_date: addDays(today, 1), end_date: addDays(today, 3), multiplier: 2 };
  const rates = new Map([[product.id, 3]]);
  const [baseline] = reorderSuggestions([product], [], rates, [], null, today);
  const [boosted] = reorderSuggestions([product], [], rates, [event], null, today);
  assert.equal(boosted.qty, baseline.qty * 2);
  assert.equal(boosted.event.label, 'Diwali');
  assert.equal(eventBoost([{ ...event, multiplier: 8 }, event], product.category, today, addDays(today, 3)).multiplier, 3);
  assert.equal(eventBoost([event], product.category, today, today).multiplier, 1);
});

test('weather uses matching days and falls back cleanly when the API rejects', async (t) => {
  const cache = new Map();
  const storage = { getItem: (key) => cache.get(key) ?? null, setItem: (key, value) => cache.set(key, value) };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const daily = { time: [today, addDays(today, 1)], temperature_2m_max: [35, 36], precipitation_probability_max: [61, null] };
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ daily }) }));
  assert.equal(weatherBoost(daily, 'Cold drinks', today, today).multiplier, 1);
  assert.equal(weatherBoost(daily, 'Cold drinks', today, addDays(today, 1)).multiplier, 1.4);
  assert.equal(weatherBoost(daily, 'Snacks', today, today).multiplier, 1.3);
  assert.deepEqual(await fetchWeather({ latitude: 1, longitude: 2 }), daily);
  fetch.mock.mockImplementation(async () => { throw new TypeError('offline'); });
  assert.deepEqual(await fetchWeather({ latitude: 1, longitude: 2 }), daily);
  assert.equal(await fetchWeather({ latitude: 2, longitude: 2 }), null);
  assert.equal(weatherBoost(null, 'Snacks', today, today).multiplier, 1);
});

test('expiry projections cannot sell the same demand from two batches', () => {
  const product = { id: 'milk', cost: 24, price: 32 };
  const batch = { product_id: product.id, qty: 10, expiry_date: addDays(today, 2), received_date: today };
  const lots = [{ ...batch, id: 'a' }, { ...batch, id: 'b' }];
  const risks = batchRisks(lots, [product], new Map([['milk', 5]]), today);
  assert.deepEqual(risks.map(({ id, level, discount }) => [id, level, discount]), [['b', 'red', 40], ['a', 'green', 0]]);
  assert.equal(breakEvenDiscount(32, 24), 25);
  const date = addDays(today, -1);
  const rates = dailyRates([{ product_id: 'milk', qty: 15, sold_at: `${date}T06:00:00Z` }], today);
  assert.equal(rates.get('milk'), 1);
});
