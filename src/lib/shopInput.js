const amountLimit = 9_999_999_999.99;
export const saleItemLimit = 50;
export const saleQuantityLimit = 100_000;

/** @param {unknown} value @returns {boolean} */
export function isShopDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function inRange(number, low, high) {
  return Number.isFinite(number) && number >= low && number <= high;
}

function validatePrices({ cost, price }) {
  if (!inRange(cost, 0, amountLimit) || !inRange(price, 0.01, amountLimit)) {
    throw new Error('Enter a valid unit cost and selling price.');
  }
}

/**
 * Validate and normalize fields shared by the browser demo and Supabase shop.
 * @param {'products'|'batches'|'events'} table
 * @param {Record<string, unknown>} row
 * @returns {Record<string, unknown>}
 */
export function validateInventoryRow(table, row) {
  if (table === 'products' || table === 'events') {
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!name || name.length > 120) throw new Error('Enter a name of 1 to 120 characters.');
    row = { ...row, name };
  }

  if (table === 'products') {
    validatePrices(row);
    if (!Number.isInteger(row.lead_time_days) || !inRange(row.lead_time_days, 1, 90)) {
      throw new Error('Enter a lead time of 1 to 90 whole days.');
    }
    if (row.barcode != null && typeof row.barcode !== 'string') throw new Error('Enter a barcode as text.');
    const barcode = row.barcode?.trim() || null;
    if (barcode && (barcode.length > 100 || /\p{Cc}/u.test(barcode))) {
      throw new Error('Enter a printable barcode of up to 100 characters.');
    }
    row = { ...row, barcode };
  }

  if (table === 'batches') {
    validatePrices(row);
    if (
      !isShopDate(row.received_date) ||
      !isShopDate(row.expiry_date) ||
      row.expiry_date < row.received_date
    ) {
      throw new Error('Enter valid dates with expiry on or after receipt.');
    }
    if ('qty' in row && (!Number.isInteger(row.qty) || !inRange(row.qty, row.id ? 0 : 1, 1_000_000))) {
      throw new Error('Enter a valid whole-number stock quantity.');
    }
  }

  if (table === 'events') {
    if (!isShopDate(row.start_date) || !isShopDate(row.end_date) || row.end_date < row.start_date) {
      throw new Error('Enter valid event dates with the end on or after the start.');
    }
    if (!inRange(row.multiplier, 1, 99)) throw new Error('Enter a multiplier between 1 and 99.');
  }

  return row;
}

/** @param {unknown} items @returns {boolean} */
export function validSaleItems(items) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= saleItemLimit &&
    items.every(
      (item) =>
        typeof item?.product_id === 'string' &&
        Boolean(item.product_id.trim()) &&
        Number.isInteger(item.qty) &&
        inRange(item.qty, 1, saleQuantityLimit),
    )
  );
}

/** @param {{latitude: number, longitude: number}} settings */
export function validateShopLocation(settings) {
  if (!inRange(settings.latitude, -90, 90) || !inRange(settings.longitude, -180, 180)) {
    throw new Error('Enter a latitude between −90 and 90 and a longitude between −180 and 180.');
  }
}
