import { dateKey, daysBetween } from './dates.js';
import { expiryRules } from './decisionRules.js';

export const breakEvenDiscount = (price, cost) => (price > 0 ? ((price - cost) / price) * 100 : 0);

export function batchRisks(batches, products, rates, today = dateKey()) {
  const { amberFrom, redAbove, markdownScale, markdownCap } = expiryRules;
  const productById = new Map(products.map((product) => [product.id, product]));
  const projectedByProduct = new Map();
  return batches
    .filter((batch) => batch.qty > 0 && productById.has(batch.product_id))
    .sort(compareBatches)
    .map((batch) => {
      const product = productById.get(batch.product_id);
      const days = daysBetween(today, batch.expiry_date);
      const rate = rates.get(product.id) || 0;
      const alreadyProjected = projectedByProduct.get(product.id) || 0;
      // Earlier batches already claimed part of this product's demand before this expiry date.
      const projected = Math.min(batch.qty, Math.max(0, rate * days - alreadyProjected));
      projectedByProduct.set(product.id, alreadyProjected + projected);
      const atRisk = batch.qty - projected;
      const fraction = atRisk / batch.qty;
      const level = fraction > redAbove ? 'red' : fraction >= amberFrom ? 'amber' : 'green';
      const discount = Math.min(markdownCap, Math.round(fraction * markdownScale));
      return {
        ...batch,
        product,
        days,
        rate,
        alreadyProjected,
        projected,
        atRisk,
        fraction,
        level,
        discount,
      };
    })
    .sort((a, b) => b.fraction - a.fraction || compareBatches(a, b));
}

export function compareBatches(a, b) {
  return (
    a.expiry_date.localeCompare(b.expiry_date) ||
    a.received_date.localeCompare(b.received_date) ||
    a.id.localeCompare(b.id)
  );
}

export function discountedPrice(price, discount) {
  const cents = Math.round(Number(price) * 100);
  const basisPoints = Math.round(Number(discount) * 100);
  return Math.round((cents * (10000 - basisPoints)) / 10000) / 100;
}

export const salePrice = (batch) => discountedPrice(batch.price, batch.discount_pct);
