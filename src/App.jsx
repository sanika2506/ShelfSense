import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import { Navbar, Topbar, views } from './components/Navbar.jsx';
import { Button, Empty, Message } from './components/UI.jsx';
import MarkdownDialog from './components/MarkdownDialog.jsx';
import SpecularButton from './components/SpecularButton.jsx';
import Dashboard from './pages/Dashboard.jsx';
import useShop from './hooks/useShop.js';
import useShopForecast from './hooks/useShopForecast.js';
import { recoveryCallback, supabase } from './lib/supabase.js';
import { unwrap } from './lib/store.js';

const pageByRoute = {
  dashboard: Dashboard,
  inventory: lazy(() => import('./pages/Inventory.jsx')),
  sales: lazy(() => import('./pages/Sales.jsx')),
  reorders: lazy(() => import('./pages/Reorders.jsx')),
  events: lazy(() => import('./pages/Events.jsx')),
  settings: lazy(() => import('./pages/Settings.jsx')),
};
const Login = lazy(() => import('./pages/Login.jsx'));
const getLocation = () => window.location.hash;

function subscribeToLocation(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

export default function App() {
  const hash = useSyncExternalStore(subscribeToLocation, getLocation);
  const [slug, search = ''] = hash.replace(/^#\/?/, '').split('?');
  const route = slug === 'login' || views.some((view) => view.route === slug) ? slug : 'dashboard';
  const routeParams = new URLSearchParams(search);
  const forceDemo = new URLSearchParams(window.location.search).get('demo') === '1';
  const [auth, setAuth] = useState({ ready: !supabase || forceDemo, user: null });
  const [recovering, setRecovering] = useState(recoveryCallback && !forceDemo);
  const [markdown, setMarkdown] = useState(null);
  const [toast, setToast] = useState('');
  const { user } = auth;
  const userId = user?.id;
  const reviewingExpiry = route === 'inventory' && routeParams.get('filter') === 'attention';
  const shop = useShop(supabase, userId, recovering, reviewingExpiry, setToast);
  const { data, error, reload, clearShop, save, remove, record, applyDiscount, saveSettings, shopAction } =
    shop;
  const { today, risks, reorders, weatherStatus, health } = useShopForecast(data, auth.ready);

  useEffect(() => {
    if (!supabase || forceDemo) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setAuth({ ready: true, user: session?.user || null });
    });
    return () => subscription.unsubscribe();
  }, [forceDemo]);

  useEffect(() => {
    if (recovering && userId) window.history.replaceState(null, '', '/app?reset=1');
  }, [recovering, userId]);

  useEffect(() => {
    const label = route === 'login' ? 'Sign in' : views.find((page) => page.route === route).label;
    document.title = label + ' · ShelfSense';
    setMarkdown(null);
    window.scrollTo(0, 0);
  }, [route, search]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 6500);
    return () => clearTimeout(timer);
  }, [toast]);

  async function signOut() {
    unwrap(await supabase.auth.signOut());
    clearShop();
    location.hash = '/login';
  }

  function enterShop(message) {
    setRecovering(false);
    window.history.replaceState(null, '', '/app');
    window.dispatchEvent(new Event('hashchange'));
    if (message) setToast(message);
  }

  if (!auth.ready)
    return (
      <main className="loading-screen" role="status">
        Opening ShelfSense…
      </main>
    );
  if (recovering || (route === 'login' && !user)) {
    const initialMode = routeParams.get('mode') === 'signup' ? 'signup' : 'login';
    return (
      <Login
        key={initialMode}
        initialMode={initialMode}
        onAccess={enterShop}
        recovery={recovering}
        hasRecoverySession={Boolean(user)}
      />
    );
  }
  const activeRoute = route === 'login' ? 'dashboard' : route;
  const Page = pageByRoute[activeRoute];
  const pageProps = {
    data,
    today,
    risks,
    reorders,
    params: routeParams,
    suggestions: reorders,
    weatherStatus,
    events: data?.events,
    settings: data?.settings,
    demo: !user,
    user,
    onMarkdown: setMarkdown,
    save,
    remove,
    record,
    saveSettings,
    signOut,
    shopAction,
  };

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content').focus();
        }}
      >
        Skip to content
      </a>
      <Navbar route={activeRoute} demo={!user} user={user} health={health} />
      <div className="workspace">
        <Topbar route={activeRoute} demo={!user} user={user} />
        <main id="main-content" className="workspace-content" tabIndex={-1}>
          {error && user && (
            <div className="data-error">
              <Message>{error}</Message>
              <Button variant="secondary" onClick={reload}>
                <RotateCw size={17} /> Reload shop
              </Button>
            </div>
          )}
          {data ? (
            <Suspense
              fallback={
                <p className="muted" role="status">
                  Opening workspace section…
                </p>
              }
            >
              <Page key={[activeRoute, search, userId || 'demo'].join(':')} {...pageProps} />
            </Suspense>
          ) : (
            !error && (
              <div className="panel" role="status">
                <Empty title="Loading your shop" detail="Fetching inventory and sales from Supabase." />
              </div>
            )
          )}
        </main>
      </div>
      {markdown && <MarkdownDialog batch={markdown} close={() => setMarkdown(null)} save={applyDiscount} />}
      {toast && (
        <div className="toast" role="status">
          <Check size={19} />
          <span>{toast}</span>
          <SpecularButton aria-label="Dismiss notification" onClick={() => setToast('')}>
            <X size={17} />
          </SpecularButton>
        </div>
      )}
    </div>
  );
}
