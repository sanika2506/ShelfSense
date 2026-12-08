import { money } from '../../lib/dates.js';
import { Empty, PanelHeader, TableRegion } from '../UI.jsx';

const saleDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export default function SalesHistory({ sales, names }) {
  return (
    <section className="panel history-panel">
      <PanelHeader title="Recent sales" description="Latest 25 entries" />
      {!sales.length ? (
        <Empty title="No sales logged" detail="Record a sale to start building your forecast." />
      ) : (
        <TableRegion label="Recent sales table">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th>Total</th>
                <th>Source</th>
                <th>Recorded</th>
              </tr>
            </thead>
            <tbody>
              {sales.slice(0, 25).map((sale) => (
                <tr key={sale.id}>
                  <td>
                    <strong>{names.get(sale.product_id)}</strong>
                  </td>
                  <td>{sale.qty}</td>
                  <td>{money(sale.total)}</td>
                  <td>
                    <span className="period-chip">{sale.source}</span>
                  </td>
                  <td>{saleDate.format(new Date(sale.sold_at))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
      )}
    </section>
  );
}
