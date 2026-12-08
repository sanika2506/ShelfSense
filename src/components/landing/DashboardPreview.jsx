import { ArrowUpRight, Bell, ReceiptText, Store } from 'lucide-react';
import FadeContent from '../FadeContent.jsx';
import SpecularButton from '../SpecularButton.jsx';
import { money } from '../../lib/dates.js';
import { demoUrl } from '../../lib/entry.js';

export default function DashboardPreview({ preview }) {
  const peak = Math.max(1, ...preview.series);
  const weeklyRevenue = preview.series.reduce((total, value) => total + value, 0);

  return (
    <FadeContent
      as="section"
      id="live-demo"
      className="land-preview"
      aria-label="Live demo preview"
      threshold={0.08}
      effect="fade"
      duration={0.45}
      initialOpacity={0.65}
    >
      <img
        className="land-preview-art"
        src="/landing-retail-art.webp"
        width="880"
        height="880"
        alt=""
        fetchPriority="high"
      />
      <div className="land-preview-dashboard">
        <header className="land-preview-header">
          <span className="land-preview-store">
            <Store size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Corner Shop</strong>
            <small>Inventory overview</small>
          </div>
          <span className="land-preview-status">
            <span /> Sample data
          </span>
        </header>
        <div className="land-kpis">
          <div>
            <small>Sellable stock</small>
            <strong>
              {preview.stock} <span>units</span>
            </strong>
          </div>
          <div>
            <small>Products</small>
            <strong>{preview.products}</strong>
          </div>
        </div>
        <div className="land-preview-chart">
          <div className="land-chart-title">
            <div>
              <strong>Sales activity</strong>
              <small>Last 7 days</small>
            </div>
            <b>{money(weeklyRevenue)}</b>
          </div>
          <div
            className="land-preview-bars"
            role="img"
            aria-label="Revenue for the last seven complete days of the sample shop"
          >
            {preview.series.map((value, index) => (
              <span key={index} style={{ '--bar-height': `${(value / peak) * 100}%` }} />
            ))}
          </div>
        </div>
      </div>
      <div className="land-preview-alert">
        <span className="land-alert-icon">
          <Bell size={17} aria-hidden="true" />
        </span>
        <div>
          <strong>Batch expiry alert</strong>
          <small>
            {preview.expiry.product} · {preview.expiry.timing}
          </small>
        </div>
      </div>
      <div className="land-preview-sales">
        <header>
          <strong>Recent sales</strong>
          <ReceiptText size={15} aria-hidden="true" />
        </header>
        <ul>
          {preview.recentSales.map((sale) => (
            <li key={sale.id}>
              <span>{sale.product}</span>
              <strong>{money(sale.total)}</strong>
            </li>
          ))}
        </ul>
      </div>
      <SpecularButton className="land-button land-button-dark land-preview-open" href={demoUrl}>
        Open Demo <ArrowUpRight size={14} aria-hidden="true" />
      </SpecularButton>
    </FadeContent>
  );
}
