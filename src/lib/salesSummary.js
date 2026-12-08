import { addDays, dateKey } from './dates.js';

/** Group daily revenue for the seven complete shop days before today. */
export function dailyRevenueSeries(sales, today) {
  const series = Array.from({ length: 7 }, (_, index) => ({
    date: addDays(today, index - 7),
    revenue: 0,
  }));
  const byDate = new Map(series.map((point) => [point.date, point]));
  for (const sale of sales) {
    const point = byDate.get(dateKey(sale.sold_at));
    if (point) point.revenue += Number(sale.total);
  }
  return series;
}
