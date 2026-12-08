import { useState } from 'react';
import { ArrowRight, Check, Circle } from 'lucide-react';
import { Button, Message, PanelHeader } from './UI.jsx';

const steps = [
  { key: 'product_added', label: 'Add a product', route: 'inventory?new=product' },
  { key: 'sale_recorded', label: 'Record a sale', route: 'sales' },
  { key: 'expiry_reviewed', label: 'Check the expiry watchlist', route: 'inventory?filter=attention' },
];

export default function Onboarding({ setup, onAction }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!setup) return null;
  const allDone = steps.every(({ key }) => setup[key]);
  if (!setup.show_intro && allDone) return null;

  async function choose(action) {
    setBusy(true);
    setError('');
    try { await onAction(action); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <section className="panel onboarding-panel">
    <PanelHeader title={setup.show_intro ? 'Your shop is ready' : 'Set up your shop'}
      description={setup.show_intro ? 'Explore the sample inventory or clear the samples and add your own stock.' : 'Complete these three steps to put your inventory to work.'} />
    {setup.show_intro && <div className="onboarding-choices">
      <Button onClick={() => choose('keep_samples')} disabled={busy}>Explore with sample data</Button>
      <Button variant="secondary" onClick={() => choose('start_fresh')} disabled={busy}>Start fresh</Button>
      <Message>{error}</Message>
    </div>}
    {!allDone && <ol className="onboarding-list" aria-label="Shop setup checklist">
      {steps.map(({ key, label, route }) => <li key={key}>
        {setup[key] ? <span><Check size={17} /> {label}<span className="sr-only"> (completed)</span></span>
          : <a href={`#/${route}`}><Circle size={17} /> {label} <ArrowRight size={15} /></a>}
      </li>)}
    </ol>}
  </section>;
}
