import { useState } from 'react';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { categories } from '../lib/catalog.js';
import { addDays, shortDate } from '../lib/dates.js';
import {
  Button,
  Dialog,
  EditForm,
  Empty,
  IconButton,
  PageHeader,
  PanelHeader,
  TableRegion,
} from '../components/UI.jsx';

function EventEditor({ row, close, save, today }) {
  return (
    <Dialog
      title={row?.id ? 'Edit event' : 'Add event'}
      description="Set the expected demand change for a product category."
      close={close}
    >
      <EditForm
        submit={row?.id ? 'Save event' : 'Add event'}
        onClose={close}
        onSave={(form) => {
          if (form.get('end') < form.get('start'))
            throw new Error('End date must be on or after the start date.');
          return save('events', {
            ...(row?.id && { id: row.id }),
            name: form.get('name').trim(),
            start_date: form.get('start'),
            end_date: form.get('end'),
            category: form.get('category'),
            multiplier: Number(form.get('multiplier')),
            demo_example: false,
          });
        }}
      >
        <label>
          Event name
          <input name="name" required maxLength={120} defaultValue={row?.name} placeholder="e.g. Christmas" />
        </label>
        <div className="field-grid">
          <label>
            Start date
            <input type="date" name="start" required defaultValue={row?.start_date || today} />
          </label>
          <label>
            End date
            <input type="date" name="end" required defaultValue={row?.end_date || addDays(today, 2)} />
          </label>
          <label>
            Category
            <select name="category" defaultValue={row?.category || 'Sweets'}>
              <option>All categories</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label>
            Demand multiplier
            <input
              name="multiplier"
              type="number"
              required
              step=".01"
              min="1"
              max="99"
              defaultValue={row?.multiplier || 1.5}
            />
          </label>
        </div>
        <p className="muted">Overlapping events use the largest multiplier, capped at ×3.</p>
      </EditForm>
    </Dialog>
  );
}

export default function Events({ events, today, save, remove }) {
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const ordered = events
    .slice()
    .sort((a, b) => (a.end_date < today) - (b.end_date < today) || a.start_date.localeCompare(b.start_date));
  return (
    <>
      <PageHeader
        label="DEMAND PLANNING"
        title="Events"
        description="Plan for festivals, promotions, and seasonal demand."
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus size={17} /> Add event
          </Button>
        }
      />
      <section className="panel">
        <PanelHeader
          title="Event calendar"
          description="An event affects reorders when its dates overlap the forecast window."
        />
        {ordered.length ? (
          <TableRegion label="Demand events table">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Dates</th>
                  <th>Category</th>
                  <th>Multiplier</th>
                  <th>Status</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {ordered.map((event) => (
                  <tr key={event.id}>
                    <td>
                      <div className="event-name">
                        <CalendarDays size={18} />
                        <div>
                          <strong>{event.name}</strong>
                          {event.demo_example && <small>Sample dates</small>}
                        </div>
                      </div>
                    </td>
                    <td>
                      {shortDate(event.start_date)}
                      {event.end_date !== event.start_date && ` – ${shortDate(event.end_date)}`}
                    </td>
                    <td>{event.category}</td>
                    <td>
                      <span className="boost festival">
                        ×{Number(event.multiplier).toFixed(2).replace(/0$/, '')}
                      </span>
                    </td>
                    <td>
                      <span className="period-chip">
                        {event.end_date < today ? 'Ended' : event.start_date <= today ? 'Active' : 'Upcoming'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <IconButton
                          label={`Edit ${event.name} ${event.category}`}
                          onClick={() => setEditing(event)}
                        >
                          <Pencil size={16} />
                        </IconButton>
                        <IconButton
                          label={`Delete ${event.name} ${event.category}`}
                          onClick={() => setDeleting(event)}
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
          <Empty title="No events scheduled" detail="Add an event to adjust the forecast for a category." />
        )}
      </section>
      {editing && <EventEditor row={editing} today={today} save={save} close={() => setEditing(null)} />}
      {deleting && (
        <Dialog
          title={`Delete ${deleting.name}?`}
          description="This event will no longer affect reorders."
          close={() => setDeleting(null)}
        >
          <EditForm
            submit="Delete event"
            onClose={() => setDeleting(null)}
            onSave={() => remove('events', deleting.id)}
          />
        </Dialog>
      )}
    </>
  );
}
