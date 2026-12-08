import { Activity, ArrowUpRight, CalendarDays, ChartNoAxesCombined, ChevronDown, LayoutDashboard,
  LogIn, Mic, Package, ReceiptText, Settings, Sprout } from 'lucide-react';
import { Button } from './UI.jsx';
import { speechSupported } from './VoiceButton.jsx';
import { loginUrl } from '../lib/entry.js';

export const views = [
  { route: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { route: 'inventory', label: 'Inventory', icon: Package },
  { route: 'sales', label: 'Sales', icon: ReceiptText },
  { route: 'reorders', label: 'Reorders', icon: ChartNoAxesCombined },
  { route: 'events', label: 'Events', icon: CalendarDays },
  { route: 'settings', label: 'Settings', icon: Settings },
];

export function Brand() {
  return <a className="brand" href="#/dashboard" aria-label="ShelfSense overview">
    <span className="brand-mark"><Sprout size={23} strokeWidth={2.1} /></span>
    <span>Shelf<span>Sense</span><small>INVENTORY COPILOT</small></span>
  </a>;
}

export function Navbar({ route, demo, user, health }) {
  return <aside className="sidebar">
    <Brand />
    <div className="store-switch">
      <span className="store-icon">{demo ? 'C' : (user?.email?.[0] || 'S').toUpperCase()}</span>
      <span><strong>{demo ? 'Corner Shop' : 'My shop'}</strong><small>{demo ? 'Demo workspace' : user?.email}</small></span>
      <a href="#/settings" aria-label="Workspace settings"><ChevronDown size={15} /></a>
    </div>
    <p className="nav-label">WORKSPACE</p>
    <nav aria-label="Workspace">
      {views.map(({ route: id, label, icon: Icon }) => <a key={id} href={`#/${id}`}
        aria-current={route === id ? 'page' : undefined}><Icon size={19} /><span>{label}</span></a>)}
    </nav>
    <div className="sidebar-bottom">
      <a className="shop-status" href="#/dashboard">
        <span className="health-icon"><Activity size={18} /></span>
        <span><small>SHOP HEALTH</small><strong>{health === null ? 'No data yet' : `${health} / 100`}</strong></span>
        <ArrowUpRight size={15} />
      </a>
      {demo && <a className="account-link" href={loginUrl}><LogIn size={17} /> Sign in to your shop</a>}
    </div>
  </aside>;
}

export function Topbar({ route, demo, user }) {
  const page = views.find((view) => view.route === route);
  return <div className="topbar">
    <div className="mobile-brand"><Brand /></div>
    <div className="breadcrumb">Workspace <span>/</span> <strong>{page?.label}</strong></div>
    <div className="topbar-actions">
      {demo && <span className="demo-badge"><span /> Demo mode</span>}
      <Button variant="secondary" onClick={() => { location.hash = speechSupported() ? '/sales?mode=voice' : '/sales'; }}>
        {speechSupported() ? <Mic size={17} /> : <ReceiptText size={17} />}<span>{speechSupported() ? 'Voice sale' : 'Log sale'}</span>
      </Button>
      <a className="avatar" title={demo ? 'Account' : user?.email} aria-label="Account settings" href={demo ? loginUrl : '#/settings'}>
        {demo ? 'CS' : user?.email?.slice(0, 2).toUpperCase()}
      </a>
    </div>
  </div>;
}
