import { useState } from 'react';
import { CloudSun, LogOut, MapPin } from 'lucide-react';
import { Button, Dialog, EditForm, Message, PageHeader, PanelHeader } from '../components/UI.jsx';
import { loginUrl } from '../lib/entry.js';

export default function Settings({ settings, demo, user, saveSettings, signOut, shopAction }) {
  const [signoutError, setSignoutError] = useState('');
  const [resetting, setResetting] = useState(false);
  return <>
    <PageHeader label="WORKSPACE" title="Settings" description="Manage your shop location and account." />
    <div className="settings-grid">
      <section className="panel padded-panel">
        <PanelHeader title="Weather location" description="ShelfSense uses your coordinates for a three-day Open-Meteo forecast." action={<MapPin size={21} />} />
        <EditForm onClose={() => {}} onSave={(form) => saveSettings({
          latitude: Number(form.get('latitude')), longitude: Number(form.get('longitude')),
        })} hideCancel submit="Save location">
          <div className="field-grid">
            <label>Latitude<input type="number" required name="latitude" min="-90" max="90" step="any" defaultValue={settings.latitude} /></label>
            <label>Longitude<input type="number" required name="longitude" min="-180" max="180" step="any" defaultValue={settings.longitude} /></label>
          </div>
          {settings.sample_weather && <Message kind="notice">The demo uses a sample forecast. Save a location to switch to live weather.</Message>}
        </EditForm>
      </section>
      <section className="panel padded-panel">
        <PanelHeader title={demo ? 'Demo workspace' : 'Your account'} description={demo
          ? 'Demo inventory and sales are saved in this browser.' : user?.email} action={<CloudSun size={22} />} />
        {demo ? <a href={loginUrl} className="button primary">Sign in to your shop</a>
          : <Button variant="secondary" onClick={async () => {
            try { await signOut(); } catch (error) { setSignoutError(error.message); }
          }}><LogOut size={17} /> Sign out</Button>}
        <div className="settings-reset">
          <Button variant="secondary" onClick={() => setResetting(true)}>Reset sample data</Button>
        </div>
        <Message>{signoutError}</Message>
      </section>
    </div>
    {resetting && <Dialog title="Reset sample data?" close={() => setResetting(false)}
      description={demo ? 'This restores the demo to its original sample inventory and replaces changes made in this browser.'
        : 'This refreshes sample inventory and sales history. The reset keeps the products, stock, and sales you added.'}>
      <EditForm submit="Reset sample data" onClose={() => setResetting(false)} onSave={() => shopAction('reset_samples')} />
    </Dialog>}
  </>;
}
