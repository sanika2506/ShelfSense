export const weatherRefreshMs = 3 * 60 * 60 * 1000;

export const weatherRules = [
  {
    field: 'temperature_2m_max',
    compare: (value) => value > 35,
    label: 'Hot weather',
    categories: ['Cold drinks', 'Ice cream', 'Water'],
    multiplier: 1.4,
  },
  {
    field: 'precipitation_probability_max',
    compare: (value) => value > 60,
    label: 'Rain forecast',
    categories: ['Tea', 'Snacks', 'Umbrellas'],
    multiplier: 1.3,
  },
  {
    field: 'temperature_2m_min',
    compare: (value) => value < 15,
    label: 'Cold weather',
    categories: ['Hot beverages', 'Soups'],
    multiplier: 1.3,
  },
];

export function weatherBoost(forecast, category, start, end) {
  return weatherRules.reduce(
    (best, rule) => {
      if (!rule.categories.includes(category) || rule.multiplier <= best.multiplier) return best;
      const matches = forecast?.time?.some((day, index) => {
        const value = forecast[rule.field]?.[index];
        return day >= start && day <= end && Number.isFinite(value) && rule.compare(value);
      });
      return matches ? rule : best;
    },
    { multiplier: 1 },
  );
}

export async function fetchWeather({ latitude, longitude }, signal) {
  const cacheKey = `shelfsense-weather:${latitude},${longitude}`;
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (cached && Date.now() - cached.savedAt < weatherRefreshMs) return cached.daily;
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  try {
    const params = new URLSearchParams({
      latitude,
      longitude,
      timezone: 'auto',
      forecast_days: 3,
      daily: weatherRules.map((rule) => rule.field).join(','),
    });
    const timeout = AbortSignal.timeout(8000);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      signal: requestSignal,
    });
    if (!response.ok) return null;
    const { daily } = await response.json();
    if (!daily?.time?.length) return null;
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), daily }));
    } catch {
      /* The live forecast still works. */
    }
    return daily;
  } catch {
    return null;
  }
}
