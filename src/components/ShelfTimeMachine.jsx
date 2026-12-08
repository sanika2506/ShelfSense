import { useId, useMemo, useState } from 'react';
import { money, shortDate } from '../lib/dates.js';
import { projectionRules } from '../lib/decisionRules.js';
import { projectStock } from '../lib/stockProjection.js';
import { Empty } from './UI.jsx';

const units = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const { horizon, promotionStart, promotionEnd, promotionMultiplier } = projectionRules;

export default function ShelfTimeMachine({ batches, risks, suggestions, today }) {
  const titleId = useId();
  const [productId, setProductId] = useState('');
  const [day, setDay] = useState(7);
  const [applyMarkdown, setApplyMarkdown] = useState(false);
  const [reorder, setReorder] = useState(false);
  const [promotion, setPromotion] = useState(false);
  const forecast = suggestions.find((item) => item.product.id === productId) ?? suggestions[0];
  const markdown = risks
    .filter(
      (batch) =>
        batch.product_id === forecast?.product.id &&
        batch.days >= 0 &&
        batch.level !== 'green' &&
        batch.discount > batch.discount_pct,
    )
    .reduce(
      (best, batch) => (!best || batch.atRisk * batch.cost > best.atRisk * best.cost ? batch : best),
      null,
    );
  const input = useMemo(() => ({ today, batches, forecast }), [today, batches, forecast]);
  const baseline = useMemo(() => (forecast ? projectStock(input) : null), [forecast, input]);
  const scenario = useMemo(
    () =>
      forecast
        ? projectStock({ ...input, markdown: applyMarkdown ? markdown : null, reorder, promotion })
        : null,
    [applyMarkdown, forecast, input, markdown, promotion, reorder],
  );

  return (
    <section className="panel planning-panel" aria-labelledby={titleId}>
      <header className="panel-heading">
        <div>
          <h2 id={titleId}>Shelf Time Machine</h2>
          <p>Compare the next {horizon} days of stock, expiry cost, and revenue.</p>
        </div>
      </header>
      {!forecast ? (
        <Empty title="No stock forecast yet" detail="Add a product to explore its next two weeks." />
      ) : (
        <div className="planning-body">
          <div className="planning-controls">
            <label>
              Product to project
              <select value={forecast.product.id} onChange={(event) => setProductId(event.target.value)}>
                {suggestions.map(({ product }) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="slider-label">
              <span>
                Projection day{' '}
                <strong>
                  {day === 0 ? 'Opening stock' : `Day ${day} · ${shortDate(scenario.days[day].date)}`}
                </strong>
              </span>
              <input
                type="range"
                min="0"
                max={horizon}
                value={day}
                onChange={(event) => setDay(Number(event.target.value))}
                aria-valuetext={
                  day === 0 ? 'Opening stock' : `Day ${day}, ${shortDate(scenario.days[day].date)}`
                }
              />
            </label>
          </div>
          <fieldset className="planning-options">
            <legend>What if?</legend>
            <label>
              <input
                type="checkbox"
                checked={Boolean(markdown) && applyMarkdown}
                disabled={!markdown}
                onChange={(event) => setApplyMarkdown(event.target.checked)}
              />
              {markdown ? `Apply the suggested ${markdown.discount}% markdown` : 'No new markdown suggested'}
            </label>
            <label>
              <input
                type="checkbox"
                checked={forecast.qty > 0 && reorder}
                disabled={forecast.qty === 0}
                onChange={(event) => setReorder(event.target.checked)}
              />
              {forecast.qty > 0 ? `Place the suggested ${forecast.qty}-unit reorder` : 'No reorder suggested'}
            </label>
            <label>
              <input
                type="checkbox"
                checked={promotion}
                onChange={(event) => setPromotion(event.target.checked)}
              />
              Add a promotion on days {promotionStart}–{promotionEnd} (+
              {Math.round((promotionMultiplier - 1) * 100)}% demand)
            </label>
          </fieldset>
          <p className="muted">
            Next batch expiry{' '}
            <strong>{baseline.nextExpiry ? shortDate(baseline.nextExpiry) : 'No sellable batch'}</strong>
            {' · '}Forecast <strong>{units.format(forecast.rate)} units/day</strong>
          </p>
          <table className="projection-table">
            <caption className="sr-only">Current forecast compared with your scenario</caption>
            <thead>
              <tr>
                <th scope="col">Estimate</th>
                <th scope="col">Current forecast</th>
                <th scope="col">Your scenario</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Stock remaining</th>
                <td>{units.format(baseline.days[day].stock)} units</td>
                <td>{units.format(scenario.days[day].stock)} units</td>
              </tr>
              <tr>
                <th scope="row">Expiry cost</th>
                <td>{money(baseline.days[day].wasteCost)}</td>
                <td>{money(scenario.days[day].wasteCost)}</td>
              </tr>
              <tr>
                <th scope="row">Sales revenue</th>
                <td>{money(baseline.days[day].revenue)}</td>
                <td>{money(scenario.days[day].revenue)}</td>
              </tr>
              <tr>
                <th scope="row">First shortage in {horizon} days</th>
                <td>{baseline.stockout ? shortDate(baseline.stockout) : 'None forecast'}</td>
                <td>{scenario.stockout ? shortDate(scenario.stockout) : 'None forecast'}</td>
              </tr>
            </tbody>
          </table>
          <p className="muted">
            Stock sells by earliest expiry. A reorder arrives after the product’s lead time, and its expiry is
            assumed to fall after this projection. Added markdown percentage points model a proportional
            demand lift while the selected lot has stock.
          </p>
        </div>
      )}
    </section>
  );
}
