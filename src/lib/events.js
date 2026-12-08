import { forecastRules } from './decisionRules.js';

export function eventBoost(events, category, start, end) {
  return events
    .filter(
      (event) =>
        (event.category === category || event.category === 'All categories') &&
        event.start_date <= end &&
        event.end_date >= start &&
        Number(event.multiplier) > 1,
    )
    .reduce(
      (best, event) => {
        const multiplier = Math.min(forecastRules.eventCap, Number(event.multiplier));
        return multiplier > best.multiplier ? { label: event.name, multiplier } : best;
      },
      { multiplier: 1 },
    );
}
