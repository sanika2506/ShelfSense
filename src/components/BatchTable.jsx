import { Pencil, Tag, Trash2 } from 'lucide-react';
import { money, shortDate } from '../lib/dates.js';
import { salePrice } from '../lib/risk.js';
import { Empty, IconButton, RiskBadge, TableRegion } from './UI.jsx';
import RiskTrace from './RiskTrace.jsx';

export default function BatchTable({ batches, today, onEdit, onRemove, onMarkdown }) {
  if (!batches.length)
    return <Empty title="No matching batches" detail="Change the search or add a batch to get started." />;
  return (
    <TableRegion label="Inventory batches table">
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Units</th>
            <th>Expiry date</th>
            <th>Cost / price</th>
            <th>Risk</th>
            <th className="align-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {batches.map((batch) => (
            <tr key={batch.id}>
              <td>
                <strong>{batch.product.name}</strong>
                <small>{batch.product.category}</small>
              </td>
              <td>{batch.qty}</td>
              <td>
                {shortDate(batch.expiry_date)}
                <small>{batch.expiry_date === today ? 'Today' : ''}</small>
              </td>
              <td>
                {money(batch.cost)} / {money(salePrice(batch))}
                {batch.discount_pct > 0 && <small>{batch.discount_pct}% markdown applied</small>}
              </td>
              <td>
                {batch.level ? (
                  <>
                    <RiskBadge level={batch.level} expired={batch.expiry_date < today} />
                    <RiskTrace batch={batch} />
                  </>
                ) : (
                  <span className="muted">Sold out</span>
                )}
              </td>
              <td>
                <div className="row-actions">
                  {batch.qty > 0 && batch.expiry_date >= today && (
                    <IconButton label={`Markdown ${batch.product.name}`} onClick={() => onMarkdown(batch)}>
                      <Tag size={17} />
                    </IconButton>
                  )}
                  <IconButton label={`Edit ${batch.product.name} batch`} onClick={() => onEdit(batch)}>
                    <Pencil size={16} />
                  </IconButton>
                  <IconButton label={`Delete ${batch.product.name} batch`} onClick={() => onRemove(batch)}>
                    <Trash2 size={16} />
                  </IconButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}
