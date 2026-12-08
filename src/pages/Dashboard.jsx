import { lazy, Suspense, useMemo } from 'react';
import {
  Boxes,
  CalendarDays,
  ChartNoAxesCombined,
  CircleAlert,
  IndianRupee,
  Plus,
  Undo2,
} from 'lucide-react';
import { money, shortDate } from '../lib/dates.js';
import { dailyRevenueSeries } from '../lib/salesSummary.js';
import ActionCard from '../components/ActionCard.jsx';
import Onboarding from '../components/Onboarding.jsx';
import RiskTrace from '../components/RiskTrace.jsx';
import { Button, Empty, PageHeader, PanelHeader, RiskBadge, TextLink } from '../components/UI.jsx';

const SalesChart = lazy(() => import('../components/Charts.jsx'));

export default function Dashboard({ data, risks, reorders, today, onMarkdown, shopAction }) {
  const atRisk = risks.filter((batch) => batch.level !== 'green');
  const priority = atRisk
    .filter((batch) => batch.days >= 0 && batch.discount > batch.discount_pct)
    .sort((a, b) => b.atRisk * b.cost - a.atRisk * a.cost)[0];
  const inStock = data.batches
    .filter((batch) => batch.expiry_date >= today)
    .reduce((sum, batch) => sum + batch.qty, 0);
  const lowStock = reorders.filter((item) => item.qty > 0).length;
  const salesSeries = useMemo(() => dailyRevenueSeries(data.sales, today), [data.sales, today]);
  const revenue = salesSeries.reduce((sum, day) => sum + day.revenue, 0);
  const stats = [
    {
      label: 'Sellable units',
      value: inStock,
      detail: `Across ${data.products.length} products`,
      icon: Boxes,
      tone: 'green',
    },
    {
      label: 'Batches at risk',
      value: atRisk.length,
      detail: `${atRisk.filter((batch) => batch.level === 'red').length} high priority`,
      icon: CircleAlert,
      tone: 'orange',
    },
    {
      label: 'Reorder alerts',
      value: lowStock,
      detail: 'Forecast-based suggestions',
      icon: ChartNoAxesCombined,
      tone: 'blue',
    },
    {
      label: 'Stock cost at risk',
      value: money(atRisk.reduce((sum, batch) => sum + batch.atRisk * batch.cost, 0)),
      detail: 'Estimated at purchase cost',
      icon: IndianRupee,
      tone: 'yellow',
    },
  ];
  return (
    <>
      <PageHeader
        label="SHOP OVERVIEW"
        title="Inventory overview"
        description="Catch expiry risks and plan what to restock."
        actions={
          <>
            <span className="date-chip">
              <CalendarDays size={16} /> {shortDate(today)}
            </span>
            <Button href="#/inventory?new=batch">
              <Plus size={18} /> Add batch
            </Button>
          </>
        }
      />
      <Onboarding setup={data.onboarding} onAction={shopAction} />
      <ActionCard batch={priority} stocked={data.batches.length > 0} onMarkdown={onMarkdown} />
      <div className="stats-grid">
        {stats.map(({ label, value, detail, icon: Icon, tone }) => (
          <section className="stat-card" key={label}>
            <div>
              <span className={`stat-icon ${tone}`}>
                <Icon size={19} />
              </span>
              <h2>{label}</h2>
            </div>
            <strong>{value}</strong>
            <p>{detail}</p>
          </section>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <PanelHeader
            title="Sales activity"
            description="Daily revenue"
            action={<span className="period-chip">Last 7 days</span>}
          />
          <div className="chart-total">
            {money(revenue)} <span>Total revenue</span>
          </div>
          <Suspense
            fallback={
              <div className="chart" role="status">
                Loading sales chart…
              </div>
            }
          >
            <SalesChart series={salesSeries} />
          </Suspense>
        </section>
        <section className="panel watch-panel">
          <PanelHeader
            title="Expiry watchlist"
            description="Batches that need attention"
            action={<TextLink to="inventory?filter=attention">View all</TextLink>}
          />
          {atRisk.length ? (
            <ul className="watch-list">
              {atRisk.slice(0, 5).map((batch) => (
                <li key={batch.id}>
                  <span className={`watch-icon ${batch.level}`}>
                    <Undo2 size={19} />
                  </span>
                  <div>
                    <strong>{batch.product.name}</strong>
                    <small>
                      {batch.qty} units ·{' '}
                      {batch.days < 0 ? 'Expired' : `Expires ${shortDate(batch.expiry_date)}`}
                    </small>
                  </div>
                  <RiskBadge level={batch.level} expired={batch.days < 0} />
                  <RiskTrace batch={batch} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No batches at risk" detail="At-risk batches will appear here." />
          )}
        </section>
      </div>
    </>
  );
}
