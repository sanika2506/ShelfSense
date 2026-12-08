import { useEffect, useMemo, useState } from 'react';
import { dateKey } from '../lib/dates.js';
import { demoWeather } from '../lib/demo.js';
import { dailyRates, reorderSuggestions } from '../lib/forecast.js';
import { batchRisks } from '../lib/risk.js';
import { shopHealth } from '../lib/shopHealth.js';
import { fetchWeather, weatherRefreshMs } from '../lib/weather.js';

export default function useShopForecast(data, ready) {
  const [today, setToday] = useState(dateKey);
  const [forecast, setForecast] = useState(null);
  const { latitude, longitude, sample_weather: sampleWeather } = data?.settings ?? {};
  const weatherKey = `${latitude},${longitude},${today}`;
  const sample = useMemo(() => (sampleWeather ? demoWeather(today) : null), [sampleWeather, today]);
  const weather = sampleWeather ? sample : forecast?.key === weatherKey ? forecast.daily : null;
  const weatherStatus = sampleWeather
    ? 'Sample weather forecast'
    : weather
      ? '3-day weather forecast'
      : forecast?.key === weatherKey
        ? 'Weather forecast unavailable'
        : 'Checking weather forecast';

  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!ready || latitude === undefined || longitude === undefined || sampleWeather) return;
    const controller = new AbortController();
    const poll = () =>
      fetchWeather({ latitude, longitude }, controller.signal).then((daily) => {
        if (!controller.signal.aborted) setForecast({ key: weatherKey, daily });
      });
    poll();
    const timer = setInterval(poll, weatherRefreshMs);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [ready, latitude, longitude, sampleWeather, weatherKey]);

  const sales = data?.sales;
  const products = data?.products;
  const batches = data?.batches;
  const events = data?.events;
  const rates = useMemo(() => dailyRates(sales ?? [], today), [sales, today]);
  const risks = useMemo(
    () => (products ? batchRisks(batches, products, rates, today) : []),
    [batches, products, rates, today],
  );
  const reorders = useMemo(
    () => (products ? reorderSuggestions(products, batches, rates, events, weather, today) : []),
    [products, batches, rates, events, weather, today],
  );

  return { today, risks, reorders, weatherStatus, health: shopHealth(data, risks, reorders) };
}
