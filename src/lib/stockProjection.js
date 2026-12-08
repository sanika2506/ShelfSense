import { addDays } from './dates.js';
import { projectionRules } from './decisionRules.js';
import { compareBatches, salePrice } from './risk.js';

/**
 * Run a 14-day FEFO simulation. Day zero is opening stock; day one closes the current shop day.
 * @param {{ today: string, batches: object[], forecast: object, markdown?: object, reorder?: boolean, promotion?: boolean }} options
 */
export function projectStock({ today, batches, forecast, markdown, reorder = false, promotion = false }) {
  const { horizon, promotionStart, promotionEnd, promotionMultiplier } = projectionRules;
  const lots = batches
    .filter(
      (batch) => batch.product_id === forecast.product.id && batch.expiry_date >= today && batch.qty > 0,
    )
    .map((batch) => ({
      ...batch,
      discount_pct: batch.id === markdown?.id ? markdown.discount : batch.discount_pct,
    }))
    .sort(compareBatches);
  const arrival = forecast.product.lead_time_days;
  const nextExpiry = lots[0]?.expiry_date ?? null;
  const stock = () => lots.reduce((sum, lot) => sum + lot.qty, 0);
  const days = [{ date: today, stock: stock(), wasteCost: 0, revenue: 0 }];
  let stockout = null;
  let wasteCost = 0;
  let revenue = 0;

  for (let day = 1; day <= horizon; day++) {
    const date = addDays(today, day - 1);
    if (reorder && forecast.qty > 0 && day - 1 === arrival) {
      // Incoming stock has no known expiry; keep it behind existing stock during the simulation.
      lots.push({
        qty: forecast.qty,
        expiry_date: addDays(today, horizon),
        cost: forecast.product.cost,
        price: forecast.product.price,
        discount_pct: 0,
      });
    }
    const markedLot = markdown && lots.find((lot) => lot.id === markdown.id && lot.qty > 0);
    const uplift = markedLot ? 1 + (markdown.discount - markdown.discount_pct) / 100 : 1;
    const event = promotion && day >= promotionStart && day <= promotionEnd ? promotionMultiplier : 1;
    let demand = forecast.rate * uplift * event;
    for (const lot of lots) {
      const sold = Math.min(demand, lot.qty);
      demand -= sold;
      lot.qty -= sold;
      revenue += sold * salePrice(lot);
      if (lot.expiry_date === date) {
        wasteCost += lot.qty * lot.cost;
        lot.qty = 0;
      }
    }
    if (!stockout && demand > 1e-9) stockout = date;
    days.push({ date, stock: stock(), wasteCost, revenue });
  }

  return { days, nextExpiry, stockout };
}
