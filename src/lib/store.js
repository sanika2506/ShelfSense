import { addDays, dateKey } from './dates.js';
import { defaultSettings } from './catalog.js';
import { createDemo } from './demo.js';
import { compareBatches, salePrice } from './risk.js';
import { saleItemLimit, saleQuantityLimit } from './shopInput.js';

export const demoKey = 'shelfsense-demo-v1';

export function readDemo() {
  try {
    const data = JSON.parse(localStorage.getItem(demoKey));
    if (data?.requests && Array.isArray(data.products) && Array.isArray(data.batches)) {
      data.batches = data.batches.map((batch) => ({ discount_pct: 0, ...batch }));
      return data;
    }
  } catch {
    /* Start a fresh demo if storage is unavailable or invalid. */
  }
  return createDemo();
}

export async function changeDemo(update) {
  const change = () => {
    const data = readDemo();
    update(data);
    localStorage.setItem(demoKey, JSON.stringify(data));
    return data;
  };
  return navigator.locks ? navigator.locks.request(demoKey, change) : change();
}

export function recordDemoSale(data, items, source, requestId, today = dateKey()) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > saleItemLimit ||
    !['manual', 'voice'].includes(source) ||
    !requestId
  ) {
    throw new Error('Invalid sale request.');
  }
  const request = JSON.stringify({ items, source });
  if (data.requests[requestId]) {
    if (data.requests[requestId] !== request)
      throw new Error('This sale request already exists with different items.');
    return;
  }
  const batches = data.batches.map((batch) => ({ ...batch }));
  const sales = items.map(({ product_id, qty }) => {
    const product = data.products.find((item) => item.id === product_id);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > saleQuantityLimit)
      throw new Error('Choose a product and enter a valid quantity.');
    const eligible = batches
      .filter((batch) => batch.product_id === product_id && batch.expiry_date >= today && batch.qty > 0)
      .sort(compareBatches);
    const available = eligible.reduce((sum, batch) => sum + batch.qty, 0);
    if (available < qty)
      throw new Error(`Only ${available} sellable units of ${product.name} are available.`);
    let remaining = qty;
    let cents = 0;
    for (const batch of eligible) {
      const take = Math.min(remaining, batch.qty);
      batch.qty -= take;
      cents += take * Math.round(salePrice(batch) * 100);
      remaining -= take;
      if (!remaining) break;
    }
    return {
      id: crypto.randomUUID(),
      product_id,
      qty,
      source,
      price: Math.round(cents / qty) / 100,
      total: cents / 100,
      sold_at: new Date().toISOString(),
    };
  });
  data.batches = batches;
  data.sales.unshift(...sales);
  data.requests[requestId] = request;
}

export function markdownDemo(data, id, discount, expected) {
  const batch = data.batches.find((lot) => lot.id === id);
  if (!batch || batch.qty < 1 || batch.expiry_date < dateKey())
    throw new Error('This batch no longer has sellable stock.');
  if (batch.discount_pct === discount) return;
  if (batch.discount_pct !== expected) throw new Error('The batch discount changed. Refresh and try again.');
  data.actions.unshift({
    id: crypto.randomUUID(),
    type: 'markdown',
    status: 'applied',
    product_id: batch.product_id,
    batch_id: id,
    created_at: new Date().toISOString(),
    detail: { qty: batch.qty, previous_discount_pct: batch.discount_pct, discount_pct: discount },
  });
  batch.discount_pct = discount;
}

export function saveDemoRow(data, table, row, expectedQty) {
  if (
    table === 'products' &&
    data.products.some(
      (product) =>
        product.id !== row.id &&
        (product.name.toLowerCase() === row.name.toLowerCase() ||
          (row.barcode && product.barcode === row.barcode)),
    )
  ) {
    throw new Error('A product already uses that name or barcode.');
  }
  const index = data[table].findIndex((item) => item.id === row.id);
  if (row.id && index === -1) throw new Error('This record was removed. Refresh and try again.');
  if (table === 'batches' && row.id && 'qty' in row && data.batches[index].qty !== expectedQty) {
    throw new Error('Stock changed while you were editing. Refresh and try again.');
  }
  if (index === -1) {
    const defaults = table === 'batches' ? { discount_pct: 0 } : {};
    data[table].push({ id: crypto.randomUUID(), ...defaults, ...row });
  } else {
    data[table][index] = { ...data[table][index], ...row };
  }
}

export function removeDemoRow(data, table, id) {
  if (
    table === 'products' &&
    [data.batches, data.sales, data.actions].some((rows) => rows.some((row) => row.product_id === id))
  ) {
    throw new Error('This product is referenced by inventory, sales, or actions.');
  }
  data[table] = data[table].filter((row) => row.id !== id);
}

export function unwrap({ data, error }) {
  if (error) {
    if (error.code === '23503') throw new Error('This record is referenced by inventory, sales, or actions.');
    if (error.code === '23505') throw new Error('A record already uses that name or barcode.');
    throw new Error(error.message);
  }
  return data;
}

async function readAll(query) {
  const pageSize = 500;
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const data = unwrap(await query.range(offset, offset + pageSize - 1));
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function readShop(client, action = 'initialize') {
  const setup = await client.rpc('setup_shop', { p_action: action });
  const onboarding = action === 'initialize' && setup.error?.code === 'PGRST202' ? null : unwrap(setup);
  const salesSince = addDays(dateKey(), -30);
  const [products, batches, sales, events, actions, settings] = await Promise.all([
    readAll(client.from('products').select().order('name').order('id')),
    readAll(client.from('batches').select().order('expiry_date').order('id')),
    readAll(
      client
        .from('sales')
        .select()
        .gte('sold_at', `${salesSince}T00:00:00+05:30`)
        .order('sold_at', { ascending: false })
        .order('id'),
    ),
    readAll(client.from('events').select().order('start_date').order('id')),
    readAll(client.from('actions').select().order('created_at', { ascending: false }).order('id')),
    client.from('shop_settings').select().maybeSingle().then(unwrap),
  ]);
  return { products, batches, sales, events, actions, settings: settings || defaultSettings, onboarding };
}

export async function saveShopRow(client, table, row, expectedQty) {
  const { id, ...fields } = row;
  if (!id) return client.from(table).insert(fields);

  let update = client.from(table).update(fields).eq('id', id);
  // The quantity guard prevents editing stale stock after a sale on another device.
  if (table === 'batches' && 'qty' in fields) update = update.eq('qty', expectedQty);
  const result = await update.select('id').maybeSingle();
  if (!result.error && !result.data) throw new Error('This record changed. Refresh and try again.');
  return result;
}

export const removeShopRow = (client, table, id) => client.from(table).delete().eq('id', id);
export const recordShopSale = (client, items, source, requestId) =>
  client.rpc('log_sales', { p_items: items, p_source: source, p_request_id: requestId });
export const markdownShopBatch = (client, id, discount, expected) =>
  client.rpc('apply_markdown', { p_batch_id: id, p_discount: discount, p_expected_discount: expected });
export const saveShopLocation = (client, ownerId, settings) =>
  client.from('shop_settings').upsert({ owner_id: ownerId, ...settings });
export const reviewShopExpiry = async (client) =>
  unwrap(await client.rpc('setup_shop', { p_action: 'review_expiry' }));
