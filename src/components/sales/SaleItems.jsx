import { Trash2 } from 'lucide-react';
import { saleQuantityLimit } from '../../lib/shopInput.js';
import { IconButton } from '../UI.jsx';

export default function SaleItems({ rows, setRows, available, products, busy, mode }) {
  return (
    <div className="sales-items">
      {rows.map((row, index) => (
        <div className={`sales-line ${row.text && !row.product_id ? 'unmatched' : ''}`} key={row.key}>
          <label>
            Product {index + 1}
            <select
              aria-label={`Product ${index + 1}`}
              value={row.product_id}
              required
              disabled={busy}
              onChange={(event) =>
                setRows(
                  rows.map((item) =>
                    item.key === row.key ? { ...item, product_id: event.target.value } : item,
                  ),
                )
              }
            >
              <option value="">Choose a product</option>
              {products.map((product) => (
                <option value={product.id} key={product.id}>
                  {product.name} · {available.get(product.id) || 0} in stock
                </option>
              ))}
            </select>
            {row.text && !row.product_id && <small>No clear match for “{row.text}”.</small>}
          </label>
          <label>
            Quantity
            <input
              type="number"
              aria-label={`Quantity ${index + 1}`}
              required
              min="1"
              max={saleQuantityLimit}
              value={row.qty}
              disabled={busy}
              onChange={(event) =>
                setRows(
                  rows.map((item) => (item.key === row.key ? { ...item, qty: event.target.value } : item)),
                )
              }
            />
          </label>
          <IconButton
            label={`Remove item ${index + 1}`}
            disabled={busy || (mode === 'manual' && rows.length === 1)}
            onClick={() => setRows(rows.filter((item) => item.key !== row.key))}
          >
            <Trash2 size={17} />
          </IconButton>
        </div>
      ))}
    </div>
  );
}
