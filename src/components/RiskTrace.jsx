import { Info } from 'lucide-react';
import { useState } from 'react';
import { money } from '../lib/dates.js';
import { expiryRules, forecastRules } from '../lib/decisionRules.js';
import SpecularButton from './SpecularButton.jsx';

const units = (value) => value.toFixed(2);

export default function RiskTrace({ batch, markdown = false, className = '' }) {
  const [open, setOpen] = useState(false);
  if (batch.projected === undefined) return null;
  const { amberFrom, redAbove, markdownScale, markdownCap } = expiryRules;
  const unsoldPercent = (batch.fraction * 100).toFixed(1);

  return (
    <details
      className={`why risk-trace ${className}`}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <SpecularButton as="summary">
        <Info size={14} aria-hidden="true" /> Why this?
      </SpecularButton>
      {open && (
        <>
          <p>
            {batch.qty} units in this batch ·{' '}
            {batch.days < 0 ? `${Math.abs(batch.days)} days past expiry` : `${batch.days} days to expiry`}
          </p>
          <p>
            Sales from the last {forecastRules.historyDays} complete days predict {units(batch.rate)}{' '}
            units/day. Weekend sales count ×{forecastRules.weekendWeight}. This expiry estimate uses the sales
            baseline.
          </p>
          <p>
            {units(batch.rate)} units/day × {batch.days} days − {units(batch.alreadyProjected)} units
            allocated to earlier batches. Capped between zero and the batch quantity, that projects{' '}
            {units(batch.projected)} units sold.
          </p>
          <p>
            {batch.qty} − {units(batch.projected)} = {units(batch.atRisk)} unsold ({unsoldPercent}%), worth{' '}
            {money(batch.atRisk * batch.cost)} at purchase cost. Watch starts at {amberFrom * 100}% unsold and
            High risk starts above {redAbove * 100}%.
          </p>
          {markdown && (
            <p>
              Rounded ({unsoldPercent}% × {markdownScale} points), capped at {markdownCap}%, gives the
              suggested {batch.discount}% markdown.
            </p>
          )}
        </>
      )}
    </details>
  );
}
