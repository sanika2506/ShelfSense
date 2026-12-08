import { useState } from 'react';
import { breakEvenDiscount, discountedPrice } from '../lib/risk.js';
import { money, shortDate } from '../lib/dates.js';
import { Dialog, EditForm, Message } from './UI.jsx';
import RiskTrace from './RiskTrace.jsx';

export default function MarkdownDialog({ batch, close, save }) {
  const [discount, setDiscount] = useState(batch.discount || batch.discount_pct || 0);
  const breakEven = breakEvenDiscount(Number(batch.price), Number(batch.cost));
  const price = discountedPrice(batch.price, discount);
  return (
    <Dialog
      title={`Markdown · ${batch.product.name}`}
      description={`${batch.qty} units · Expires ${shortDate(batch.expiry_date)}`}
      close={close}
    >
      <EditForm
        onClose={close}
        submit="Apply markdown"
        onSave={() => save(batch.id, discount, batch.discount_pct)}
      >
        <label className="slider-label">
          <span>
            Discount <strong>{discount}%</strong>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            name="discount"
            value={discount}
            onChange={(event) => setDiscount(Number(event.target.value))}
          />
        </label>
        <div className="simulator-results">
          <div>
            <small>Sale price per unit</small>
            <strong>{money(price)}</strong>
          </div>
          <div>
            <small>Break-even discount</small>
            <strong>{breakEven >= 0 ? `${breakEven.toFixed(1)}%` : 'Unavailable'}</strong>
          </div>
        </div>
        {price < batch.cost && (
          <Message kind="notice">At this discount, each unit sells below its cost.</Message>
        )}
        <RiskTrace batch={batch} markdown />
      </EditForm>
    </Dialog>
  );
}
