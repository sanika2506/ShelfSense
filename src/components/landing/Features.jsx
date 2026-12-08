import {
  AudioLines,
  Bell,
  Box,
  Check,
  CircleAlert,
  ClipboardList,
  Layers3,
  ScanBarcode,
  Settings2,
} from 'lucide-react';
import FadeContent from '../FadeContent.jsx';
import { mistReveal } from './reveal.js';

export default function Features({ preview }) {
  return (
    <section className="land-section" id="features">
      <FadeContent as="header" className="land-section-head" {...mistReveal}>
        <p className="land-kicker">Features</p>
        <h2>Stockroom to checkout, in one view.</h2>
        <p>See what’s on your shelves and decide what to sell, mark down, or reorder next.</p>
      </FadeContent>
      <FadeContent className="land-bento" {...mistReveal} stagger={0.1}>
        <article className="land-feature land-feature-stock">
          <span className="land-feature-icon">
            <ScanBarcode size={21} aria-hidden="true" />
          </span>
          <h3>Smart Shelf &amp; Batch Tracking</h3>
          <p>
            See quantities, costs, and expiry dates for each delivery, even when the same product has several
            batches.
          </p>
          <div className="land-feature-visual land-stock-sample">
            <div className="land-mini-head">
              <span>Inventory</span>
              <span>Sellable units</span>
            </div>
            <div>
              <span className="land-mini-icon">
                <Box size={15} aria-hidden="true" />
              </span>
              <span>
                {preview.expiry.product}
                <small>{preview.expiry.timing}</small>
              </span>
              <strong>{preview.expiry.quantity}</strong>
            </div>
            <div>
              <span className="land-mini-icon">
                <Layers3 size={15} aria-hidden="true" />
              </span>
              <span>All active batches</span>
              <strong>{preview.stock}</strong>
            </div>
          </div>
        </article>
        <article className="land-feature land-feature-alert">
          <span className="land-feature-icon">
            <Bell size={21} aria-hidden="true" />
          </span>
          <h3>Low-Stock &amp; Expiry Alerts</h3>
          <p>Catch low stock and expiring batches early, with reorder quantities and markdown suggestions.</p>
          <div className="land-feature-visual land-alert-sample">
            <CircleAlert size={19} aria-hidden="true" />
            <div>
              <strong>Expiring soon</strong>
              <small>
                {preview.expiry.product} · {preview.expiry.quantity} units
              </small>
            </div>
            <span>{preview.expiry.timing}</span>
          </div>
        </article>
        <article className="land-feature land-feature-sale">
          <span className="land-feature-icon">
            <AudioLines size={21} aria-hidden="true" />
          </span>
          <h3>Fast Sales &amp; Sale Requests</h3>
          <p>
            Log sales by hand or voice. Review items before confirming and safely retry a sale if the
            connection drops.
          </p>
          <div className="land-feature-visual land-sale-sample">
            <span className="land-mini-icon">
              <AudioLines size={16} aria-hidden="true" />
            </span>
            <span>“Sold two milk, one bread.”</span>
            <Check size={17} aria-hidden="true" />
          </div>
        </article>
        <article className="land-feature land-feature-settings">
          <span className="land-feature-icon">
            <Settings2 size={21} aria-hidden="true" />
          </span>
          <h3>Shop Settings &amp; Audit Logs</h3>
          <p>
            Manage your shop location for local forecasts. ShelfSense records applied markdowns in the shop’s
            action history.
          </p>
          <div className="land-feature-visual land-audit-sample">
            <ClipboardList size={19} aria-hidden="true" />
            <div>
              <strong>Markdown applied</strong>
              <small>Recorded in the shop’s action history</small>
            </div>
          </div>
        </article>
      </FadeContent>
    </section>
  );
}
