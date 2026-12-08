import { addDays, dateKey, daysBetween } from './dates.js';
import { createDemo } from './demo.js';

export function getPreview(today = dateKey()) {
  const { products, batches, sales } = createDemo(today);
  const productNames = new Map(products.map(({ id, name }) => [id, name]));
  const expiry =
    batches.find((batch) => productNames.get(batch.product_id) === 'Whole Wheat Bread') || batches[0];
  const expiryDays = daysBetween(today, expiry.expiry_date);
  const revenue = new Map();
  for (const sale of sales) {
    const day = dateKey(sale.sold_at);
    revenue.set(day, (revenue.get(day) || 0) + sale.total);
  }
  const series = Array.from({ length: 7 }, (_, index) => revenue.get(addDays(today, index - 7)) || 0);
  return {
    products: products.length,
    stock: batches
      .filter((batch) => batch.expiry_date >= today)
      .reduce((total, batch) => total + batch.qty, 0),
    expiry: {
      quantity: expiry.qty,
      product: productNames.get(expiry.product_id),
      timing:
        expiryDays === 1 ? '1 day left' : expiryDays === 0 ? 'Expires today' : `${expiryDays} days left`,
    },
    series,
    recentSales: sales.slice(0, 2).map((sale) => ({ ...sale, product: productNames.get(sale.product_id) })),
  };
}
