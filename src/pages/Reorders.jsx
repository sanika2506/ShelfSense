import { CalendarDays, CloudSun, Info, TrendingUp } from 'lucide-react';
import { Empty, PageHeader, PanelHeader, TextLink, TableRegion } from '../components/UI.jsx';
import SpecularButton from '../components/SpecularButton.jsx';

export default function Reorders({ suggestions, weatherStatus }) {
  const suggestedCount = suggestions.filter((item) => item.qty > 0).length;
  return (
    <>
      <PageHeader
        label="DEMAND PLANNING"
        title="Reorders"
        description="Plan stock around recent sales, upcoming events, and the weather."
        actions={<TextLink to="events">Manage events</TextLink>}
      />
      <div className="reorder-context">
        <div>
          <TrendingUp size={20} />
          <span>
            <strong>{suggestedCount} reorder suggestions</strong>
            <small>Includes a two-day safety buffer</small>
          </span>
        </div>
        <div>
          <CloudSun size={22} />
          <span>
            <strong>{weatherStatus}</strong>
            <small>
              <TextLink to="settings">Shop location</TextLink>
            </small>
          </span>
        </div>
      </div>
      <section className="panel">
        <PanelHeader title="Stock recommendations" description="Ranked by suggested order quantity." />
        {!suggestions.length ? (
          <Empty
            title="No products to forecast"
            detail="Add a product and record sales to see reorder recommendations."
          />
        ) : (
          <TableRegion label="Reorder recommendations table">
            <table className="reorder-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Sellable stock</th>
                  <th>Forecast / day</th>
                  <th>Suggested order</th>
                  <th>Demand signals</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map((item) => (
                  <tr key={item.product.id}>
                    <td>
                      <strong>{item.product.name}</strong>
                      <small>{item.product.category}</small>
                    </td>
                    <td>{item.stock}</td>
                    <td>{item.rate.toFixed(1)}</td>
                    <td>
                      <span className={`order-number ${item.qty > 0 ? 'recommended' : ''}`}>
                        {item.qty} units
                      </span>
                    </td>
                    <td>
                      <div className="boost-list">
                        {item.event.multiplier > 1 && (
                          <span className="boost festival">
                            <CalendarDays size={14} /> {item.event.label} ×{item.event.multiplier.toFixed(1)}
                          </span>
                        )}
                        {item.weather.multiplier > 1 && (
                          <span className="boost weather">
                            <CloudSun size={15} /> {item.weather.label} ×{item.weather.multiplier.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <details className="why">
                        <SpecularButton as="summary">
                          <Info size={14} /> Why this amount?
                        </SpecularButton>
                        <p>
                          {item.base.toFixed(2)} base units/day × {item.event.multiplier.toFixed(2)} event ×{' '}
                          {item.weather.multiplier.toFixed(2)} weather × {item.days} days − {item.stock} in
                          stock. Positive results are rounded up.
                        </p>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
        )}
      </section>
    </>
  );
}
