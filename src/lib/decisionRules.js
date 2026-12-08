// Forecasts use complete shop days. Overlapping events use the largest capped boost.
export const forecastRules = Object.freeze({
  historyDays: 14,
  weekendWeight: 1.25,
  safetyDays: 2,
  eventCap: 3,
});

// Fractions describe unsold stock. Markdowns are rounded to whole percentage points.
export const expiryRules = Object.freeze({
  amberFrom: 0.2,
  redAbove: 0.5,
  markdownScale: 50,
  markdownCap: 40,
});

// Waste and stockout exposure contribute equally to the 100-point health score.
export const healthRules = Object.freeze({ maxScore: 100, wasteWeight: 50, stockoutWeight: 50 });
