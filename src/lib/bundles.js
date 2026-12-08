import { daysBetween } from './dates.js';
import { bundleRules } from './decisionRules.js';
import { compareBatches, salePrice } from './risk.js';

function demoBaskets(requests) {
  return Object.values(requests).flatMap((request) => {
    try {
      const { items } = JSON.parse(request);
      return Array.isArray(items) ? [new Set(items.map((item) => item?.product_id).filter(Boolean))] : [];
    } catch {
      return [];
    }
  });
}

function cloudBaskets(sales) {
  const baskets = new Map();
  for (const sale of sales) {
    if (!sale.sold_at || !sale.product_id) continue;
    // log_sales inserts every line in one transaction; its default now() is shared by all lines.
    const key = `${sale.sold_at}:${sale.source}`;
    if (!baskets.has(key)) baskets.set(key, new Set());
    baskets.get(key).add(sale.product_id);
  }
  return baskets.values();
}

const categoryPair = (first, second) =>
  bundleRules.categoryPairs.some(([a, b]) => (first === a && second === b) || (first === b && second === a));
const cents = (value) => Math.round(Number(value) * 100);

/**
 * Match sellable expiring lots with products that sell regularly. Use one unit from each lot.
 * @param {{batches: object[], sales: object[], requests?: object, risks: object[], suggestions: object[], today: string}} shop
 */
export function recommendBundles({ batches, sales, requests, risks, suggestions, today }) {
  const { expiryWindow, minimumBaskets, targetDiscount } = bundleRules;
  const anchors = risks.filter((batch) => batch.days >= 0 && batch.days <= expiryWindow && batch.atRisk >= 1);
  if (!anchors.length) return [];

  const basketsByProduct = new Map();
  for (const basket of requests ? demoBaskets(requests) : cloudBaskets(sales)) {
    for (const id of basket) {
      if (!basketsByProduct.has(id)) basketsByProduct.set(id, []);
      basketsByProduct.get(id).push(basket);
    }
  }

  const firstLot = new Map();
  for (const batch of batches.filter((lot) => lot.qty > 0 && lot.expiry_date >= today).sort(compareBatches)) {
    if (!firstLot.has(batch.product_id)) firstLot.set(batch.product_id, batch);
  }
  const fastMovers = suggestions.filter(({ product, base }) => base > 0 && firstLot.has(product.id));
  return anchors
    .flatMap((batch) => {
      const history = basketsByProduct.get(batch.product_id) ?? [];
      const useHistory = history.length >= minimumBaskets;
      const coPurchases = new Map();
      for (const basket of history) {
        for (const id of basket) coPurchases.set(id, (coPurchases.get(id) || 0) + 1);
      }

      const matches = fastMovers.flatMap(({ product, base }) => {
        if (product.id === batch.product_id) return [];
        const count = coPurchases.get(product.id) || 0;
        if (useHistory ? !count : !categoryPair(batch.product.category, product.category)) return [];

        const partnerLot = firstLot.get(product.id);
        const cost = cents(batch.cost) + cents(partnerLot.cost);
        const regular = cents(salePrice(batch)) + cents(salePrice(partnerLot));
        const price = Math.max(cost, Math.round(regular * (1 - targetDiscount)));
        if (price >= regular) return [];

        const sellingDays = Math.min(batch.days, daysBetween(today, partnerLot.expiry_date)) + 1;
        const units = Math.min(Math.floor(batch.atRisk), partnerLot.qty, Math.ceil(base * sellingDays));
        return [
          {
            batch,
            partner: product,
            base,
            count,
            useHistory,
            price: price / 100,
            cost: cost / 100,
            regular: regular / 100,
            units,
            wasteCost: units * batch.cost,
          },
        ];
      });
      matches.sort(
        (a, b) =>
          (useHistory ? b.count - a.count : 0) ||
          b.base - a.base ||
          a.partner.name.localeCompare(b.partner.name),
      );
      return matches.slice(0, 1);
    })
    .sort((a, b) => b.wasteCost - a.wasteCost);
}
