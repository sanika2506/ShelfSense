import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { addDays, dateKey, money, shortDate } from '../lib/dates.js';

export default function SalesChart({ sales, today }) {
  const series = Array.from({ length: 7 }, (_, i) => ({ date: addDays(today, i - 7), revenue: 0 }));
  const byDate = new Map(series.map((point) => [point.date, point]));
  for (const sale of sales) {
    const point = byDate.get(dateKey(sale.sold_at));
    if (point) point.revenue += Number(sale.total);
  }
  return (
    <div>
      <div className="chart" role="group" aria-label="Revenue over the last seven complete days">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={series} margin={{ top: 10, right: 12, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="sale-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#80b291" stopOpacity={0.36} />
                <stop offset="100%" stopColor="#cde7d4" stopOpacity={0.12} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e9eee7" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tickLine={false}
              axisLine={false}
              tickMargin={12}
              tick={{ fill: '#6b786e', fontSize: 11 }}
              minTickGap={15}
            />
            <YAxis
              tickFormatter={(value) => (value >= 1000 ? `₹${value / 1000}k` : `₹${value}`)}
              tickLine={false}
              axisLine={false}
              width={43}
              tick={{ fill: '#6b786e', fontSize: 11 }}
            />
            <Tooltip
              labelFormatter={shortDate}
              formatter={(value) => [money(value), 'Revenue']}
              contentStyle={{ border: '1px solid #dce6dc', borderRadius: 12, fontSize: 13 }}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#30734d"
              strokeWidth={2.5}
              fill="url(#sale-fill)"
              activeDot={{ stroke: 'white', strokeWidth: 2, r: 5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="chart-data">
        <summary>View daily revenue data</summary>
        <table>
          <caption className="sr-only">Revenue over the last seven complete days</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {series.map(({ date, revenue }) => (
              <tr key={date}>
                <th scope="row">{shortDate(date)}</th>
                <td>{money(revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
