import { useMemo } from 'react';
import { money, shortDate } from '../lib/dates.js';
import { recommendBundles } from '../lib/bundles.js';
import { bundleRules } from '../lib/decisionRules.js';
import { Empty, PanelHeader } from './UI.jsx';

export default function SmartBundles({ data, risks, suggestions, today }) {
  const { batches, sales, requests } = data;
  const bundles = useMemo(
    () => recommendBundles({ batches, sales, requests, risks, suggestions, today }),
    [batches, sales, requests, risks, suggestions, today],
  );

  return (
    <section className="panel planning-panel" aria-label="Smart Bundles">
      <PanelHeader
        title="Smart Bundles"
        description="Pair stock nearing expiry with products that sell regularly."
      />
      {bundles.length ? (
        <ul className="bundle-list">
          {bundles.map(({ batch, partner, useHistory, count, price, cost, regular, units, wasteCost }) => (
            <li key={batch.id}>
              <h3>
                {batch.product.name} + {partner.name}
              </h3>
              <p className="muted">
                {batch.product.name} expires {shortDate(batch.expiry_date)} ·{' '}
                {useHistory
                  ? `Bought together in ${count} ${count === 1 ? 'sale' : 'sales'}`
                  : 'Category match based on limited sale history'}
              </p>
              <dl className="bundle-facts">
                <div>
                  <dt>Bundle price</dt>
                  <dd>
                    {money(price)} <s>{money(regular)}</s>
                  </dd>
                </div>
                <div>
                  <dt>Combined unit cost</dt>
                  <dd>{money(cost)}</dd>
                </div>
                <div>
                  <dt>Estimated waste reduction</dt>
                  <dd>
                    Up to {units} {units === 1 ? 'unit' : 'units'} · {money(wasteCost)} in stock cost
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title="No bundle matches today"
          detail={`Suggestions require a batch with stock at risk in the next ${bundleRules.expiryWindow} days and a compatible in-stock product.`}
        />
      )}
    </section>
  );
}
