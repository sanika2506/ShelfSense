import { useRef, useState } from 'react';
import { Check, Mic, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { money } from '../lib/dates.js';
import { parseVoice } from '../lib/voiceParser.js';
import VoiceButton, { speechSupported } from '../components/VoiceButton.jsx';
import { Button, Empty, IconButton, Message, PageHeader, PanelHeader } from '../components/UI.jsx';

const newLine = () => ({ key: crypto.randomUUID(), product_id: '', qty: 1 });
const saleDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});

export default function Sales({ data, today, record, params }) {
  const [mode, setMode] = useState(params.get('mode') === 'voice' ? 'voice' : 'manual');
  const [manual, setManual] = useState([newLine()]);
  const [transcript, setTranscript] = useState('');
  const [voice, setVoice] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const request = useRef(null);
  const products = data.products.slice().sort((a, b) => a.name.localeCompare(b.name));
  const byId = new Map(products.map((product) => [product.id, product.name]));
  const available = new Map();
  for (const batch of data.batches) {
    if (batch.expiry_date >= today) available.set(batch.product_id, (available.get(batch.product_id) || 0) + batch.qty);
  }
  const rows = mode === 'voice' ? voice : manual;
  const setRows = mode === 'voice' ? setVoice : setManual;
  const totals = new Map();
  for (const row of rows) {
    if (row.product_id) totals.set(row.product_id, (totals.get(row.product_id) || 0) + Number(row.qty || 0));
  }
  const shortage = [...totals].find(([id, qty]) => qty > (available.get(id) || 0));

  function review(value) {
    setTranscript(value);
    setSuccess('');
    const parsed = parseVoice(value, products).map((item) => ({ ...item, key: crypto.randomUUID() }));
    setVoice(parsed.slice(0, 50));
    setError(parsed.length > 50 ? 'Only the first 50 items are shown. Split the transcript into smaller sales.'
      : !parsed.length ? 'Enter what you sold to review the items.' : '');
  }
  async function save(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    const items = rows.map((row) => ({ product_id: row.product_id, qty: Number(row.qty) }));
    if (!items.length || items.some((item) => !item.product_id || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 100000)) {
      setError('Choose a product and valid quantity for each item.');
      return;
    }
    const signature = JSON.stringify({ items, mode });
    if (request.current?.signature !== signature) request.current = { signature, id: crypto.randomUUID() };
    setBusy(true);
    try {
      await record(items, mode, request.current.id);
      request.current = null;
      setRows(mode === 'voice' ? [] : [newLine()]);
      setTranscript('');
      setSuccess(`Recorded ${items.reduce((sum, item) => sum + item.qty, 0)} units. Stock was deducted from the earliest sellable batches.`);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  function selectMode(value) {
    setMode(value);
    setError('');
    setSuccess('');
  }
  return <>
    <PageHeader label="CHECKOUT" title="Sales" description="Log every sale and automatically deduct the stock that expires first." />
    <section className="panel sale-panel">
      <PanelHeader title="Record a sale" description="Each item uses the price of the batch it was sold from." />
      <div className="segments sale-tabs">
        <Button variant="tab" disabled={busy} aria-pressed={mode === 'manual'} onClick={() => selectMode('manual')}><ReceiptText size={17} /> Manual entry</Button>
        <Button variant="tab" disabled={busy} aria-pressed={mode === 'voice'} onClick={() => selectMode('voice')}><Mic size={17} /> Voice entry</Button>
      </div>
      {mode === 'voice' && <div className="voice-box">
        <div><strong>Say or type what you sold</strong><p>Try “sold two milk one bread”. Review the matches before confirming.</p></div>
        {speechSupported() && <VoiceButton disabled={busy} onTranscript={review} onError={setError} />}
        {!speechSupported() && <p className="muted">Microphone capture is unavailable here. Type the transcript or use manual entry.</p>}
        <label>Transcript<textarea value={transcript} onChange={(event) => { setTranscript(event.target.value); setVoice([]); }}
          disabled={busy} maxLength={1000} placeholder="Sold two milk one bread" /></label>
        <Button variant="secondary" disabled={busy || !transcript.trim()} onClick={() => review(transcript)}>Review items</Button>
      </div>}
      <form className="sales-form" onSubmit={save}>
        {rows.length > 0 && <div className="sales-items">
          {rows.map((row, index) => <div className={`sales-line ${row.text && !row.product_id ? 'unmatched' : ''}`} key={row.key}>
            <label>Product {index + 1}<select aria-label={`Product ${index + 1}`} value={row.product_id} required disabled={busy}
              onChange={(event) => setRows(rows.map((item) => item.key === row.key ? { ...item, product_id: event.target.value } : item))}>
              <option value="">Choose a product</option>
              {products.map((product) => <option value={product.id} key={product.id}>{product.name} · {available.get(product.id) || 0} in stock</option>)}
            </select>{row.text && !row.product_id && <small>No clear match for “{row.text}”.</small>}</label>
            <label>Quantity<input type="number" aria-label={`Quantity ${index + 1}`} required min="1" max="100000" value={row.qty} disabled={busy}
              onChange={(event) => setRows(rows.map((item) => item.key === row.key ? { ...item, qty: event.target.value } : item))} /></label>
            <IconButton label={`Remove item ${index + 1}`} disabled={busy || (mode === 'manual' && rows.length === 1)}
              onClick={() => setRows(rows.filter((item) => item.key !== row.key))}><Trash2 size={17} /></IconButton>
          </div>)}
        </div>}
        {shortage && <Message kind="notice">{byId.get(shortage[0])} has only {available.get(shortage[0]) || 0} sellable units.</Message>}
        <Message>{error}</Message>
        <Message kind="success">{success}</Message>
        {(mode === 'manual' || rows.length > 0) && <div className="form-actions sales-actions">
          <Button variant="secondary" disabled={busy || rows.length >= 50} onClick={() => setRows([...rows, newLine()])}><Plus size={17} /> Add item</Button>
          <Button type="submit" disabled={busy || !products.length}><Check size={17} /> {busy ? 'Recording…' : 'Confirm sale'}</Button>
        </div>}
      </form>
    </section>
    <section className="panel history-panel">
      <PanelHeader title="Recent sales" description="Latest 25 entries" />
      {!data.sales.length ? <Empty title="No sales logged" detail="Record a sale to start building your forecast." /> :
        <div className="table-scroll"><table><thead><tr><th>Product</th><th>Quantity</th><th>Total</th><th>Source</th><th>Recorded</th></tr></thead>
          <tbody>{data.sales.slice(0, 25).map((sale) => <tr key={sale.id}><td><strong>{byId.get(sale.product_id)}</strong></td><td>{sale.qty}</td>
            <td>{money(sale.total)}</td><td><span className="period-chip">{sale.source}</span></td><td>{saleDate.format(new Date(sale.sold_at))}</td></tr>)}</tbody></table></div>}
    </section>
  </>;
}
