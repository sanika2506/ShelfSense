import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import { resolveEntry } from './lib/entry.js';
import './styles.css';

const { workspace, canonical } = resolveEntry(window.location);
if (canonical) window.history.replaceState(window.history.state, '', canonical);
const Screen = lazy(workspace ? () => import('./App.jsx') : () => import('./pages/Landing.jsx'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <Suspense
        fallback={
          <main className="loading-screen" role="status">
            Opening ShelfSense…
          </main>
        }
      >
        <Screen />
      </Suspense>
    </AppErrorBoundary>
  </StrictMode>,
);
