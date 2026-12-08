import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import { Navbar, Topbar, views } from './components/Navbar.jsx';
import { Button, Empty, Message } from './components/UI.jsx';
import MarkdownDialog from './components/MarkdownDialog.jsx';
import SpecularButton from './components/SpecularButton.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Inventory from './pages/Inventory.jsx';
import Sales from './pages/Sales.jsx';
import Reorders from './pages/Reorders.jsx';
import Events from './pages/Events.jsx';
import Settings from './pages/Settings.jsx';
import Login from './pages/Login.jsx';
import { recoveryCallback, supabase } from './lib/supabase.js';
import { dateKey } from './lib/dates.js';
import { createDemo, demoWeather } from './lib/demo.js';
import { dailyRates, reorderSuggestions } from './lib/forecast.js';
import { batchRisks } from './lib/risk.js';
import { fetchWeather } from './lib/weather.js';
import { changeDemo, markdownDemo, readDemo, readShop, recordDemoSale, removeDemoRow, saveDemoRow, unwrap } from './lib/store.js';

const pageByRoute = { dashboard: Dashboard, inventory: Inventory, sales: Sales, reorders: Reorders, events: Events, settings: Settings };
const getLocation = () => window.location.hash;
function subscribeToLocation(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function shopHealth(data, risks, reorders) {
  if (!data?.products.length) return null;
  const total = risks.reduce((sum, lot) => sum + lot.qty, 0);
  const projectedWaste = risks.reduce((sum, lot) => sum + lot.atRisk, 0);
  const measured = reorders.filter((item) => item.base > 0);
  const short = measured.filter((item) => item.qty > 0).length;
  return Math.round(100 - (total ? 50 * projectedWaste / total : 0) - (measured.length ? 50 * short / measured.length : 0));
}

export default function App() {
  const hash = useSyncExternalStore(subscribeToLocation, getLocation);
  const [slug, search = ''] = hash.replace(/^#\/?/, '').split('?');
  const route = slug === 'login' || views.some((view) => view.route === slug) ? slug : 'dashboard';
  const routeParams = new URLSearchParams(search);
  const forceDemo = new URLSearchParams(window.location.search).get('demo') === '1';
  const [auth, setAuth] = useState({ ready: !supabase || forceDemo, user: null });
  const [recovering, setRecovering] = useState(recoveryCallback && !forceDemo);
  const [demoData, setDemoData] = useState(readDemo);
  const [shop, setShop] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [forecast, setForecast] = useState(null);
  const [today, setToday] = useState(dateKey);
  const [markdown, setMarkdown] = useState(null);
  const [toast, setToast] = useState('');
  const user = auth.user;
  const userId = user?.id;
  const currentUser = useRef(userId);
  currentUser.current = userId;
  const data = user ? (shop?.ownerId === userId ? shop.data : null) : demoData;
  const reviewingExpiry = route === 'inventory' && new URLSearchParams(search).get('filter') === 'attention';
  const expiryReviewed = data?.onboarding?.expiry_reviewed;
  const latitude = data?.settings.latitude;
  const longitude = data?.settings.longitude;
  const sampleWeather = data?.settings.sample_weather;
  const weatherKey = `${latitude},${longitude},${today}`;
  const weather = sampleWeather ? demoWeather(today) : forecast?.key === weatherKey ? forecast.daily : null;
  const weatherStatus = sampleWeather ? 'Sample weather forecast' : weather ? '3-day weather forecast'
    : forecast?.key === weatherKey ? 'Weather forecast unavailable' : 'Checking weather forecast';

  useEffect(() => {
    if (!supabase || forceDemo) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setAuth({ ready: true, user: session?.user || null });
    });
    return () => subscription.unsubscribe();
  }, [forceDemo]);

  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey()), 60_000);
    const sync = (event) => {
      if (event.key === 'shelfsense-demo-v1' || event.key === null) setDemoData(readDemo());
    };
    window.addEventListener('storage', sync);
    return () => { clearInterval(timer); window.removeEventListener('storage', sync); };
  }, []);

  useEffect(() => {
    if (!userId || recovering) return;
    let active = true;
    setLoadError('');
    readShop(supabase).then((data) => {
      if (active) setShop({ ownerId: userId, data });
    }).catch((error) => {
      if (active) setLoadError(error.message);
    });
    return () => { active = false; };
  }, [userId, refresh, recovering]);

  useEffect(() => {
    if (recovering && userId) window.history.replaceState(null, '', '/app?reset=1');
  }, [recovering, userId]);

  useEffect(() => {
    if (!userId || recovering || !reviewingExpiry || expiryReviewed !== false) return;
    let active = true;
    supabase.rpc('setup_shop', { p_action: 'review_expiry' }).then(({ data, error }) => {
      if (!error && active) setShop((current) => current?.ownerId === userId
        ? { ...current, data: { ...current.data, onboarding: data } } : current);
    });
    return () => { active = false; };
  }, [userId, reviewingExpiry, expiryReviewed, recovering]);

  useEffect(() => {
    if (!auth.ready || latitude === undefined || longitude === undefined || sampleWeather) return;
    const controller = new AbortController();
    const fetchForecast = () => fetchWeather({ latitude, longitude }, controller.signal).then((daily) => {
      if (!controller.signal.aborted) setForecast({ key: weatherKey, daily });
    });
    fetchForecast();
    const timer = setInterval(fetchForecast, 3 * 60 * 60 * 1000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [auth.ready, latitude, longitude, sampleWeather, weatherKey]);

  useEffect(() => {
    const label = route === 'login' ? 'Sign in' : views.find((page) => page.route === route).label;
    document.title = `${label} · ShelfSense`;
    setMarkdown(null);
    window.scrollTo(0, 0);
  }, [route, search]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 6500);
    return () => clearTimeout(timer);
  }, [toast]);

  const rates = useMemo(() => dailyRates(data?.sales || [], today), [data, today]);
  const risks = useMemo(() => data ? batchRisks(data.batches, data.products, rates, today) : [], [data, rates, today]);
  const reorders = data ? reorderSuggestions(data.products, data.batches, rates, data.events, weather, today) : [];

  async function mutate(live, local, success = '') {
    if (userId) {
      try {
        unwrap(await live());
      } catch (error) {
        setRefresh((count) => count + 1);
        throw error;
      }
      if (currentUser.current !== userId) return;
      try {
        const latest = await readShop(supabase);
        if (currentUser.current === userId) {
          setLoadError('');
          setShop({ ownerId: userId, data: latest });
        }
      } catch {
        setToast('Saved. Refresh the page to reload your inventory.');
        return;
      }
    } else {
      setDemoData(await changeDemo(local));
    }
    if (success) setToast(success);
  }

  function save(table, row, expectedQty) {
    if ('name' in row && !row.name) throw new Error('Enter a name.');
    const { id, ...fields } = row;
    return mutate(async () => {
      if (!id) return supabase.from(table).insert(fields);
      let update = supabase.from(table).update(fields).eq('id', id);
      if (table === 'batches' && 'qty' in fields) update = update.eq('qty', expectedQty);
      const result = await update.select('id').maybeSingle();
      if (!result.error && !result.data) throw new Error('This record changed. Refresh and try again.');
      return result;
    }, (data) => saveDemoRow(data, table, row, expectedQty), 'Changes saved.');
  }

  function remove(table, id) {
    return mutate(() => supabase.from(table).delete().eq('id', id), (data) => removeDemoRow(data, table, id), 'Record deleted.');
  }

  function record(items, source, id) {
    return mutate(() => supabase.rpc('log_sales', { p_items: items, p_source: source, p_request_id: id }),
      (data) => recordDemoSale(data, items, source, id, today));
  }

  function applyDiscount(id, discount, expected) {
    return mutate(() => supabase.rpc('apply_markdown', { p_batch_id: id, p_discount: discount, p_expected_discount: expected }),
      (data) => markdownDemo(data, id, discount, expected), 'Batch price updated.');
  }

  function saveSettings(settings) {
    return mutate(() => supabase.from('shop_settings').upsert({ owner_id: userId, ...settings }),
      (data) => { data.settings = settings; }, 'Shop location saved.');
  }

  async function signOut() {
    unwrap(await supabase.auth.signOut());
    setShop(null);
    location.hash = '/login';
  }

  async function shopAction(action) {
    if (!userId) {
      if (action === 'reset_samples') setDemoData(await changeDemo((data) => Object.assign(data, createDemo())));
    } else {
      const latest = await readShop(supabase, action);
      if (currentUser.current !== userId) return;
      setShop({ ownerId: userId, data: latest });
    }
    if (action === 'reset_samples') setToast('Sample data refreshed.');
    if (action === 'start_fresh') setToast('Sample data removed.');
  }

  function enterShop(message) {
    setRecovering(false);
    window.history.replaceState(null, '', '/app');
    window.dispatchEvent(new Event('hashchange'));
    if (message) setToast(message);
  }

  if (!auth.ready) return <main className="loading-screen" role="status">Opening ShelfSense…</main>;
  if (recovering || (route === 'login' && !user)) {
    const initialMode = routeParams.get('mode') === 'signup' ? 'signup' : 'login';
    return <Login key={initialMode} initialMode={initialMode} onAccess={enterShop}
      recovery={recovering} hasRecoverySession={Boolean(user)} />;
  }
  const activeRoute = route === 'login' ? 'dashboard' : route;
  const Page = pageByRoute[activeRoute];
  const pageProps = {
    data, today, risks, reorders, params: routeParams, suggestions: reorders, weatherStatus,
    events: data?.events, settings: data?.settings, demo: !user, user,
    onMarkdown: setMarkdown, save, remove, record, saveSettings, signOut, shopAction,
  };

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById('main-content').focus(); }}>Skip to content</a>
    <Navbar route={activeRoute} demo={!user} user={user} health={shopHealth(data, risks, reorders)} />
    <div className="workspace">
      <Topbar route={activeRoute} demo={!user} user={user} />
      <main id="main-content" className="workspace-content" tabIndex={-1}>
        {loadError && user && <div className="data-error"><Message>{loadError}</Message>
          <Button variant="secondary" onClick={() => setRefresh((count) => count + 1)}><RotateCw size={17} /> Reload shop</Button></div>}
        {data ? <Page key={`${activeRoute}:${search}:${userId || 'demo'}`} {...pageProps} />
          : !loadError && <div className="panel"><Empty title="Loading your shop" detail="Fetching inventory and sales from Supabase." /></div>}
      </main>
    </div>
    {markdown && <MarkdownDialog batch={markdown} close={() => setMarkdown(null)} save={applyDiscount} />}
    {toast && <div className="toast" role="status"><Check size={19} /><span>{toast}</span>
      <SpecularButton aria-label="Dismiss notification" onClick={() => setToast('')}><X size={17} /></SpecularButton></div>}
  </div>;
}
