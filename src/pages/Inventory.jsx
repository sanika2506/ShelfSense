import { useCallback, useState } from 'react';
import { Barcode, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { categories } from '../lib/catalog.js';
import { money } from '../lib/dates.js';
import { compareBatches } from '../lib/risk.js';
import BarcodeDialog, { barcodeSupported } from '../components/BarcodeDialog.jsx';
import BatchTable from '../components/BatchTable.jsx';
import { Button, Dialog, EditForm, Empty, IconButton, PageHeader, TableRegion } from '../components/UI.jsx';

function ProductEditor({ row, save, close }) {
  return (
    <Dialog
      title={row ? 'Edit product' : 'Add product'}
      description="Set the default pricing, lead time, and names used by voice sales."
      close={close}
    >
      <EditForm
        onClose={close}
        submit={row ? 'Save product' : 'Add product'}
        onSave={(form) =>
          save('products', {
            ...(row && { id: row.id }),
            name: form.get('name').trim(),
            category: form.get('category'),
            aliases: [
              ...new Set(
                form
                  .get('aliases')
                  .split(',')
                  .map((alias) => alias.trim())
                  .filter(Boolean),
              ),
            ],
            barcode: form.get('barcode').trim() || null,
            cost: Number(form.get('cost')),
            price: Number(form.get('price')),
            lead_time_days: Number(form.get('lead')),
          })
        }
      >
        <label>
          Product name
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={row?.name}
            placeholder="e.g. Fresh curd"
          />
        </label>
        <div className="field-grid">
          <label>
            Category
            <select name="category" defaultValue={row?.category || 'Dairy'}>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label>
            Lead time in days
            <input
              type="number"
              name="lead"
              required
              min="1"
              max="90"
              defaultValue={row?.lead_time_days ?? 2}
            />
          </label>
          <label>
            Unit cost (₹)
            <input
              type="number"
              name="cost"
              min="0"
              max="9999999999.99"
              step=".01"
              required
              defaultValue={row?.cost}
            />
          </label>
          <label>
            Selling price (₹)
            <input
              type="number"
              name="price"
              min=".01"
              max="9999999999.99"
              step=".01"
              required
              defaultValue={row?.price}
            />
          </label>
        </div>
        <label>
          Voice aliases
          <input
            name="aliases"
            defaultValue={row?.aliases?.join(', ')}
            placeholder="e.g. curd, dahi, yogurt"
            maxLength={400}
          />
        </label>
        <label>
          Barcode
          <input name="barcode" inputMode="numeric" defaultValue={row?.barcode || ''} maxLength={100} />
        </label>
      </EditForm>
    </Dialog>
  );
}

function BatchEditor({ row, products, today, save, close }) {
  const [productId, setProductId] = useState(row?.product_id || products[0]?.id || '');
  const product = products.find((item) => item.id === productId);
  const [cost, setCost] = useState(row?.cost ?? product?.cost ?? '');
  const [price, setPrice] = useState(row?.price ?? product?.price ?? '');
  function selectProduct(id) {
    const selected = products.find((item) => item.id === id);
    setProductId(id);
    setCost(selected?.cost ?? '');
    setPrice(selected?.price ?? '');
  }
  return (
    <Dialog
      title={row ? 'Edit batch' : 'Add batch'}
      description="Track stock and expiry for a single delivery."
      close={close}
    >
      <EditForm
        onClose={close}
        submit={row ? 'Save batch' : 'Add batch'}
        onSave={(form) => {
          if (form.get('received') > form.get('expiry'))
            throw new Error('Expiry must be on or after the received date.');
          return save(
            'batches',
            {
              ...(row && { id: row.id }),
              product_id: productId,
              ...(!row || row.qty !== Number(form.get('qty')) ? { qty: Number(form.get('qty')) } : {}),
              cost: Number(cost),
              price: Number(price),
              expiry_date: form.get('expiry'),
              received_date: form.get('received'),
            },
            row?.qty,
          );
        }}
      >
        <label>
          Product
          <select
            value={productId}
            disabled={Boolean(row)}
            onChange={(event) => selectProduct(event.target.value)}
            required
          >
            {products.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <div className="field-grid">
          <label>
            Quantity
            <input
              type="number"
              name="qty"
              required
              min={row ? 0 : 1}
              max="1000000"
              defaultValue={row?.qty}
            />
          </label>
          <label>
            Received date
            <input type="date" name="received" required defaultValue={row?.received_date || today} />
          </label>
          <label>
            Unit cost (₹)
            <input
              type="number"
              min="0"
              max="9999999999.99"
              step=".01"
              required
              value={cost}
              onChange={(event) => setCost(event.target.value)}
            />
          </label>
          <label>
            Selling price (₹)
            <input
              type="number"
              min=".01"
              max="9999999999.99"
              step=".01"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </label>
        </div>
        <label>
          Expiry date
          <input type="date" name="expiry" required defaultValue={row?.expiry_date} />
        </label>
      </EditForm>
    </Dialog>
  );
}

export default function Inventory({ data, risks, today, params, save, remove, onMarkdown }) {
  const [tab, setTab] = useState('batches');
  const [query, setQuery] = useState('');
  const [attention, setAttention] = useState(params.get('filter') === 'attention');
  const [editor, setEditor] = useState(() => {
    const requested = params.get('new');
    if (requested === 'product' || (requested === 'batch' && !data.products.length))
      return { table: 'products' };
    return requested === 'batch' ? { table: 'batches' } : null;
  });
  const [deletion, setDeletion] = useState(null);
  const [scan, setScan] = useState(false);
  const closeScan = useCallback(() => setScan(false), []);
  const products = [...data.products].sort((a, b) => a.name.localeCompare(b.name));
  const queryText = query.toLowerCase().trim();
  const matches = (product) =>
    [product.name, product.category, product.barcode, ...product.aliases].some((value) =>
      value?.toLowerCase().includes(queryText),
    );
  const byId = new Map(products.map((product) => [product.id, product]));
  const riskById = new Map(risks.map((risk) => [risk.id, risk]));
  const batches = data.batches
    .slice()
    .sort(compareBatches)
    .map((batch) => riskById.get(batch.id) || { ...batch, product: byId.get(batch.product_id) })
    .filter(
      (batch) =>
        batch.product && matches(batch.product) && (!attention || (batch.level && batch.level !== 'green')),
    );
  return (
    <>
      <PageHeader
        label="STOCK MANAGEMENT"
        title="Inventory"
        description="Manage products, track batches, and mark down stock near expiry."
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditor({ table: 'products' })}>
              <Plus size={17} /> Add product
            </Button>
            <Button onClick={() => setEditor({ table: products.length ? 'batches' : 'products' })}>
              <Plus size={17} /> Add batch
            </Button>
          </>
        }
      />
      <section className="panel">
        <div className="table-toolbar">
          <div className="segments" role="group" aria-label="Inventory view">
            <Button variant="tab" aria-pressed={tab === 'batches'} onClick={() => setTab('batches')}>
              Batches
            </Button>
            <Button variant="tab" aria-pressed={tab === 'products'} onClick={() => setTab('products')}>
              Products
            </Button>
          </div>
          <div className="table-filters">
            {tab === 'batches' && (
              <label className="filter-label" htmlFor="risk-filter">
                Risk
              </label>
            )}
            {tab === 'batches' && (
              <select
                id="risk-filter"
                value={attention ? 'attention' : 'all'}
                onChange={(event) => setAttention(event.target.value === 'attention')}
              >
                <option value="all">All risks</option>
                <option value="attention">Needs attention</option>
              </select>
            )}
            <label className="search">
              <Search size={17} aria-hidden="true" />
              <span>Search</span>
              <input
                type="search"
                aria-label="Search inventory"
                value={query}
                placeholder="Search name or barcode"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {barcodeSupported() && (
              <IconButton
                label="Scan barcode"
                onClick={() => {
                  setTab('products');
                  setScan(true);
                }}
              >
                <Barcode size={20} />
              </IconButton>
            )}
          </div>
        </div>
        {tab === 'batches' ? (
          <BatchTable
            batches={batches}
            today={today}
            onMarkdown={onMarkdown}
            onEdit={(row) => setEditor({ table: 'batches', row })}
            onRemove={(row) => setDeletion({ table: 'batches', row })}
          />
        ) : products.some(matches) ? (
          <TableRegion label="Products table">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Barcode</th>
                  <th>Cost / price</th>
                  <th>Lead time</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.filter(matches).map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.name}</strong>
                      <small>{row.aliases.join(', ')}</small>
                    </td>
                    <td>{row.category}</td>
                    <td>{row.barcode || '—'}</td>
                    <td>
                      {money(row.cost)} / {money(row.price)}
                    </td>
                    <td>{row.lead_time_days} d</td>
                    <td>
                      <div className="row-actions">
                        <IconButton
                          label={`Edit ${row.name}`}
                          onClick={() => setEditor({ table: 'products', row })}
                        >
                          <Pencil size={16} />
                        </IconButton>
                        <IconButton
                          label={`Delete ${row.name}`}
                          onClick={() => setDeletion({ table: 'products', row })}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
        ) : (
          <Empty title="No matching products" detail="Change the search or add a product." />
        )}
      </section>
      {editor?.table === 'products' && (
        <ProductEditor row={editor.row} save={save} close={() => setEditor(null)} />
      )}
      {editor?.table === 'batches' && (
        <BatchEditor
          row={editor.row}
          products={products}
          today={today}
          save={save}
          close={() => setEditor(null)}
        />
      )}
      {deletion && (
        <Dialog
          title={
            deletion.table === 'products'
              ? `Delete ${deletion.row.name}?`
              : `Delete ${deletion.row.product.name} batch?`
          }
          description={
            deletion.table === 'batches'
              ? 'This removes the batch and its remaining stock from inventory.'
              : 'This removes the product from your catalog.'
          }
          close={() => setDeletion(null)}
        >
          <EditForm
            onClose={() => setDeletion(null)}
            submit="Delete"
            onSave={() => remove(deletion.table, deletion.row.id)}
          />
        </Dialog>
      )}
      {scan && <BarcodeDialog close={closeScan} onCode={setQuery} />}
    </>
  );
}
