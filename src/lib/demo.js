import { addDays, dateKey } from './dates.js';
import { defaultSettings } from './catalog.js';

const catalog = [
  ['Amul Toned Milk', 'Dairy', 24, 32, 2, 'milk,amul milk,doodh'],
  ['Fresh Curd', 'Dairy', 27, 42, 2, 'curd,dahi,yogurt'],
  ['Whole Wheat Bread', 'Bakery', 29, 48, 2, 'bread,wheat bread,loaf'],
  ['Butter Cookies', 'Bakery', 39, 65, 3, 'cookies,butter cookies,biscuits'],
  ['Masala Potato Chips', 'Snacks', 12, 20, 3, 'chips,potato chips'],
  ['Besan Ladoo', 'Sweets', 92, 150, 2, 'ladoo,laddu,sweets'],
  ['Roasted Dry Fruit Mix', 'Dry fruits', 115, 180, 3, 'dry fruits,dry fruit mix'],
  ['Lemon Soda', 'Cold drinks', 16, 30, 2, 'soda,lemon soda,cold drink'],
  ['Assam Masala Chai', 'Tea', 58, 95, 3, 'tea,chai,masala chai'],
  ['Salted Butter', 'Dairy', 44, 59, 3, 'butter,salted butter'],
  ['Vanilla Ice Cream', 'Ice cream', 26, 45, 3, 'ice cream,vanilla'],
  ['Mineral Water', 'Water', 10, 20, 3, 'water,bottled water'],
  ['Tomato Soup', 'Soups', 31, 52, 3, 'soup,tomato soup'],
  ['Instant Coffee', 'Hot beverages', 91, 129, 4, 'coffee,instant coffee'],
  ['Jeera Khakhra', 'Snacks', 33, 55, 3, 'khakhra,jeera khakhra'],
  ['Kaju Katli', 'Sweets', 160, 240, 4, 'kaju katli,cashew sweets'],
  ['Chocolate Muffin', 'Bakery', 21, 38, 2, 'muffin,chocolate muffin'],
  ['Folding Umbrella', 'Umbrellas', 108, 179, 4, 'umbrella,rain umbrella'],
];

export function createDemo(today = dateKey()) {
  const products = catalog.map(([name, category, cost, price, lead_time_days, aliases], i) => ({
    id: `product-${i}`, name, category, cost, price, lead_time_days, aliases: aliases.split(','),
    barcode: String(8901001000000 + i),
  }));
  const batches = [
    [1, 28, 2, 5], [2, 18, 1, 4], [0, 12, 1, 5], [0, 54, 9, 2],
    [3, 22, 3, 6], [4, 35, 24, 7], [5, 4, 7, 3], [7, 9, 16, 5],
  ].map(([index, qty, expires, received], i) => ({
    id: `batch-${i}`, product_id: products[index].id, qty,
    expiry_date: addDays(today, expires), received_date: addDays(today, -received),
    cost: products[index].cost, price: products[index].price, discount_pct: 0,
  }));
  const baselines = [8, 3, 5, 3, 4, 4, 2, 6, 2];
  const sales = Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 30);
    const weekday = new Date(day).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    return baselines.map((base, j) => {
      const qty = Math.max(1, base + (i * (7 + j) + j * 3) % 5 - 2 + (weekend ? 2 : 0));
      return {
        id: `sale-${i}-${j}`, product_id: products[j].id, qty, price: products[j].price,
        total: qty * products[j].price, source: (i + j) % 5 === 0 ? 'voice' : 'manual',
        sold_at: `${day}T${String(5 + j).padStart(2, '0')}:15:00.000Z`,
      };
    });
  }).flat().reverse();
  const christmas = `${today.slice(0, 4)}-12-25`;
  const events = [
    { name: 'Diwali', category: 'Sweets', start_date: addDays(today, 1), end_date: addDays(today, 4), multiplier: 2, demo_example: true },
    { name: 'Diwali', category: 'Dry fruits', start_date: addDays(today, 1), end_date: addDays(today, 4), multiplier: 1.6, demo_example: true },
    { name: 'Summer season', category: 'Water', start_date: today, end_date: addDays(today, 60), multiplier: 1.25, demo_example: true },
    { name: 'Christmas', category: 'Bakery', start_date: christmas < today ? `${Number(today.slice(0, 4)) + 1}-12-25` : christmas,
      multiplier: 1.5, demo_example: false },
  ].map((event, i) => ({ ...event, id: `event-${i}`, end_date: event.end_date || event.start_date }));
  return { products, batches, sales, events, actions: [], requests: {}, settings: { ...defaultSettings, sample_weather: true } };
}

export function demoWeather(today) {
  return {
    time: [today, addDays(today, 1), addDays(today, 2)],
    temperature_2m_max: [35, 37, 36],
    temperature_2m_min: [23, 24, 25],
    precipitation_probability_max: [15, 20, 22],
  };
}
