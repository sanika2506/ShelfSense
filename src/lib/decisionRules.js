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

export const projectionRules = Object.freeze({
  horizon: 14,
  promotionStart: 3,
  promotionEnd: 5,
  promotionMultiplier: 1.25,
});

export const bundleRules = Object.freeze({
  expiryWindow: 3,
  minimumBaskets: 3,
  targetDiscount: 0.1,
  categoryPairs: [
    ['Dairy', 'Bakery'],
    ['Dairy', 'Tea'],
    ['Bakery', 'Hot beverages'],
    ['Snacks', 'Cold drinks'],
    ['Snacks', 'Tea'],
    ['Sweets', 'Dry fruits'],
    ['Sweets', 'Tea'],
  ],
});
