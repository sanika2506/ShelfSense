import { addDays, dateKey, daysBetween } from './dates.js';
import { eventBoost } from './events.js';
import { weatherBoost } from './weather.js';
import { forecastRules } from './decisionRules.js';

export const { safetyDays } = forecastRules;

/** @param {{product_id: string, sold_at: string, qty: number}[]} sales */
export function dailyRates(sales, today = dateKey()) {
  const { historyDays, weekendWeight } = forecastRules;
  const weights = Array.from({ length: historyDays }, (_, index) => {
    const day = new Date(addDays(today, index - historyDays)).getUTCDay();
    return day === 0 || day === 6 ? weekendWeight : 1;
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const rates = new Map();
  for (const sale of sales) {
    const savedAt = new Date(sale?.sold_at);
    if (!Number.isFinite(savedAt.getTime()) || !Number.isInteger(sale.qty) || sale.qty <= 0) continue;
    const index = daysBetween(today, dateKey(savedAt)) + historyDays;
    if (index < 0 || index >= weights.length) continue;
    rates.set(sale.product_id, (rates.get(sale.product_id) || 0) + (sale.qty * weights[index]) / totalWeight);
  }
  return rates;
}

export function reorderSuggestions(products, batches, rates, events, weather, today = dateKey()) {
  const stockByProduct = new Map();
  for (const batch of batches) {
    if (batch.expiry_date >= today) {
      stockByProduct.set(batch.product_id, (stockByProduct.get(batch.product_id) || 0) + batch.qty);
    }
  }
  return products
    .map((product) => {
      const days = product.lead_time_days + safetyDays;
      const end = addDays(today, days - 1);
      const base = rates.get(product.id) || 0;
      const event = eventBoost(events, product.category, today, end);
      const conditions = weatherBoost(weather, product.category, today, end);
      const rate = base * event.multiplier * conditions.multiplier;
      const stock = stockByProduct.get(product.id) || 0;
      const qty = Math.max(0, Math.ceil(rate * days - stock - 1e-9));
      return { product, base, days, stock, rate, qty, event, weather: conditions };
    })
    .sort((a, b) => b.qty - a.qty || a.product.name.localeCompare(b.product.name));
}
