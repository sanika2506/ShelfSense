import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveEntry } from './lib/entry.js';
import './styles.css';

const { workspace, canonical } = resolveEntry(window.location);
if (canonical) window.history.replaceState(window.history.state, '', canonical);
const Screen = lazy(workspace ? () => import('./App.jsx') : () => import('./pages/Landing.jsx'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<main className="loading-screen" role="status">Opening ShelfSense…</main>}>
      <Screen />
    </Suspense>
  </StrictMode>,
);
