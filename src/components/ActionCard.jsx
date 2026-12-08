import { ArrowRight, Box, CalendarClock, Sparkles, Tag } from 'lucide-react';
import { money } from '../lib/dates.js';
import { Button } from './UI.jsx';
import RiskTrace from './RiskTrace.jsx';

export default function ActionCard({ batch, stocked, onMarkdown }) {
  return (
    <section className="action-card" aria-labelledby="action-title">
      <div className="action-body">
        <span className="action-kicker">
          <Sparkles size={15} /> TODAY’S PRIORITY
        </span>
        <h2 id="action-title">
          {batch ? (
            <>
              Move your <em>{batch.product.name.toLowerCase()}</em>
              <br className="desktop-break" /> before it expires.
            </>
          ) : (
            'No new markdowns today.'
          )}
        </h2>
        <p>
          {batch
            ? `About ${Math.ceil(batch.atRisk)} units may go unsold. A markdown can help move this batch in time.`
            : stocked
              ? 'Check the expiry watchlist for batches that still need attention.'
              : 'Add inventory and log sales to get a daily markdown recommendation.'}
        </p>
        {batch ? (
          <Button variant="light" onClick={() => onMarkdown(batch)}>
            Review markdown <ArrowRight size={17} />
          </Button>
        ) : (
          <Button variant="light" href="#/inventory">
            Open inventory <ArrowRight size={17} />
          </Button>
        )}
      </div>
      {batch && (
        <div className="action-detail">
          <div className="action-product">
            <div className="action-product-icon">
              <Box size={21} />
            </div>
            <div>
              <strong>{batch.product.name}</strong>
              <span>{batch.product.category}</span>
            </div>
            <span className="action-risk">
              <span /> At risk
            </span>
          </div>
          <div className="action-facts">
            <div>
              <CalendarClock size={16} />
              <span>Expires</span>
              <strong>
                {batch.days === 0 ? 'Today' : `In ${batch.days} ${batch.days === 1 ? 'day' : 'days'}`}
              </strong>
            </div>
            <div>
              <Tag size={16} />
              <span>Suggested discount</span>
              <strong>{batch.discount}%</strong>
            </div>
            <div>
              <span className="rupee-icon">₹</span>
              <span>Stock cost at risk</span>
              <strong>{money(batch.atRisk * batch.cost)}</strong>
            </div>
          </div>
          <RiskTrace batch={batch} markdown className="risk-trace-on-dark" />
        </div>
      )}
    </section>
  );
}
