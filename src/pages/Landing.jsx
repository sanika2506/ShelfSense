import { useState } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUpRight, AudioLines, Bell, Box, Check,
  CircleAlert, ClipboardList, Cloud, Github, Layers3, PackagePlus, Play, ReceiptText,
  ScanBarcode, Settings2, Sprout, Store,
} from 'lucide-react';
import FadeContent from '../components/FadeContent.jsx';
import SpecularButton from '../components/SpecularButton.jsx';
import { addDays, dateKey, daysBetween, money } from '../lib/dates.js';
import { createDemo } from '../lib/demo.js';
import { demoUrl, loginUrl, signupUrl } from '../lib/entry.js';
import './Landing.css';

const mistReveal = { effect: 'mist', duration: 1.2, initialOpacity: 0.16 };

const links = [
  ['Features', '#features'],
  ['How It Works', '#how-it-works'],
  ['Live Demo', '#live-demo'],
];

const stats = [
  { icon: Layers3, title: 'Batch-level tracking', detail: 'Stock and expiry by batch' },
  { icon: Cloud, title: 'Cloud-saved inventory', detail: 'Stock updates with each sale' },
  { icon: ReceiptText, title: '30 days of sample sales', detail: 'Explore a stocked demo shop' },
  { icon: Play, title: 'No account for the demo', detail: 'Open it straight from your browser' },
];

const steps = [
  { icon: PackagePlus, title: 'Add your stock', detail: 'Enter products and batches with quantities, costs, and expiry dates.' },
  { icon: AudioLines, title: 'Record what sells', detail: 'Log a sale by voice or by hand. ShelfSense deducts the oldest sellable stock first.' },
  { icon: Bell, title: 'Act on the signals', detail: 'Check what’s running low, what expires soon, and how much to reorder.' },
];

function Brand() {
  return <a className="land-brand" href="/" aria-label="ShelfSense home">
    <span className="land-brand-icon"><Sprout size={20} strokeWidth={2.25} aria-hidden="true" /></span>
    <span>ShelfSense<span className="land-brand-dot">.</span></span>
  </a>;
}

function ProductLinks() {
  return links.map(([label, href]) => <a href={href} key={href}>{label}</a>);
}

function getPreview() {
  const today = dateKey();
  const { products, batches, sales } = createDemo(today);
  const productNames = new Map(products.map(({ id, name }) => [id, name]));
  const expiry = batches.find((batch) => productNames.get(batch.product_id) === 'Whole Wheat Bread') || batches[0];
  const expiryDays = daysBetween(today, expiry.expiry_date);
  const revenue = new Map();
  for (const sale of sales) {
    const day = dateKey(sale.sold_at);
    revenue.set(day, (revenue.get(day) || 0) + sale.total);
  }
  const series = Array.from({ length: 7 }, (_, index) => revenue.get(addDays(today, index - 7)) || 0);
  return {
    products: products.length,
    stock: batches.filter((batch) => batch.expiry_date >= today).reduce((total, batch) => total + batch.qty, 0),
    expiry: { quantity: expiry.qty, product: productNames.get(expiry.product_id),
      timing: expiryDays === 1 ? '1 day left' : expiryDays === 0 ? 'Expires today' : `${expiryDays} days left` },
    series,
    recentSales: sales.slice(0, 2).map((sale) => ({ ...sale, product: productNames.get(sale.product_id) })),
  };
}

function DashboardPreview({ preview }) {
  const peak = Math.max(1, ...preview.series);
  const weeklyRevenue = preview.series.reduce((total, value) => total + value, 0);

  return <FadeContent as="section" id="live-demo" className="land-preview" aria-label="Live demo preview"
    {...mistReveal} threshold={0.08}>
    <img className="land-preview-art" src="/landing-retail-art.webp" width="880" height="880" alt="" fetchPriority="high" />
    <div className="land-preview-dashboard">
      <header className="land-preview-header">
        <span className="land-preview-store"><Store size={18} aria-hidden="true" /></span>
        <div><strong>Corner Shop</strong><small>Inventory overview</small></div>
        <span className="land-preview-status"><span /> Sample data</span>
      </header>
      <div className="land-kpis">
        <div><small>Sellable stock</small><strong>{preview.stock} <span>units</span></strong></div>
        <div><small>Products</small><strong>{preview.products}</strong></div>
      </div>
      <div className="land-preview-chart">
        <div className="land-chart-title"><div><strong>Sales activity</strong><small>Last 7 days</small></div><b>{money(weeklyRevenue)}</b></div>
        <div className="land-preview-bars" role="img" aria-label="Revenue for the last seven complete days of the sample shop">
          {preview.series.map((value, index) => <span key={index} style={{ '--bar-height': `${value / peak * 100}%` }} />)}
        </div>
      </div>
    </div>
    <div className="land-preview-alert">
      <span className="land-alert-icon"><Bell size={17} aria-hidden="true" /></span>
      <div><strong>Batch expiry alert</strong><small>{preview.expiry.product} · {preview.expiry.timing}</small></div>
    </div>
    <div className="land-preview-sales">
      <header><strong>Recent sales</strong><ReceiptText size={15} aria-hidden="true" /></header>
      <ul>
        {preview.recentSales.map((sale) => <li key={sale.id}><span>{sale.product}</span><strong>{money(sale.total)}</strong></li>)}
      </ul>
    </div>
    <SpecularButton className="land-button land-button-dark land-preview-open" href={demoUrl}>
      Open Demo <ArrowUpRight size={14} aria-hidden="true" />
    </SpecularButton>
  </FadeContent>;
}

function Features({ preview }) {
  return <section className="land-section" id="features">
    <FadeContent as="header" className="land-section-head" {...mistReveal}>
      <p className="land-kicker">Features</p>
      <h2>Stockroom to checkout, in one view.</h2>
      <p>See what’s on your shelves and decide what to sell, mark down, or reorder next.</p>
    </FadeContent>
    <FadeContent className="land-bento" {...mistReveal} stagger={0.1}>
      <article className="land-feature land-feature-stock">
        <span className="land-feature-icon"><ScanBarcode size={21} aria-hidden="true" /></span>
        <h3>Smart Shelf &amp; Batch Tracking</h3>
        <p>See quantities, costs, and expiry dates for each delivery, even when the same product has several batches.</p>
        <div className="land-feature-visual land-stock-sample">
          <div className="land-mini-head"><span>Inventory</span><span>Sellable units</span></div>
          <div><span className="land-mini-icon"><Box size={15} aria-hidden="true" /></span><span>{preview.expiry.product}<small>{preview.expiry.timing}</small></span><strong>{preview.expiry.quantity}</strong></div>
          <div><span className="land-mini-icon"><Layers3 size={15} aria-hidden="true" /></span><span>All active batches</span><strong>{preview.stock}</strong></div>
        </div>
      </article>
      <article className="land-feature land-feature-alert">
        <span className="land-feature-icon"><Bell size={21} aria-hidden="true" /></span>
        <h3>Low-Stock &amp; Expiry Alerts</h3>
        <p>Catch low stock and expiring batches early, with reorder quantities and markdown suggestions.</p>
        <div className="land-feature-visual land-alert-sample">
          <CircleAlert size={19} aria-hidden="true" />
          <div><strong>Expiring soon</strong><small>{preview.expiry.product} · {preview.expiry.quantity} units</small></div>
          <span>{preview.expiry.timing}</span>
        </div>
      </article>
      <article className="land-feature land-feature-sale">
        <span className="land-feature-icon"><AudioLines size={21} aria-hidden="true" /></span>
        <h3>Fast Sales &amp; Sale Requests</h3>
        <p>Log sales by hand or voice. Review items before confirming and safely retry a sale if the connection drops.</p>
        <div className="land-feature-visual land-sale-sample">
          <span className="land-mini-icon"><AudioLines size={16} aria-hidden="true" /></span>
          <span>“Sold two milk, one bread.”</span><Check size={17} aria-hidden="true" />
        </div>
      </article>
      <article className="land-feature land-feature-settings">
        <span className="land-feature-icon"><Settings2 size={21} aria-hidden="true" /></span>
        <h3>Shop Settings &amp; Audit Logs</h3>
        <p>Manage your shop location for local forecasts. ShelfSense records applied markdowns in the shop’s action history.</p>
        <div className="land-feature-visual land-audit-sample">
          <ClipboardList size={19} aria-hidden="true" />
          <div><strong>Markdown applied</strong><small>Recorded in the shop’s action history</small></div>
        </div>
      </article>
    </FadeContent>
  </section>;
}

export default function Landing() {
  const [preview] = useState(getPreview);
  return <div className="landing" id="landing-top">
    <a className="land-skip" href="#landing-main">Skip to content</a>
    <header className="land-header land-wrap">
      <Brand />
      <nav className="land-nav" aria-label="Product"><ProductLinks /></nav>
      <div className="land-header-actions">
        <SpecularButton className="land-login" href={loginUrl}>Log In</SpecularButton>
        <SpecularButton className="land-button land-button-primary" href={signupUrl}>Start Free <ArrowUpRight size={14} aria-hidden="true" /></SpecularButton>
      </div>
    </header>

    <main id="landing-main" className="land-wrap" tabIndex={-1}>
      <section className="land-hero" aria-labelledby="landing-title">
        <FadeContent className="land-hero-copy" {...mistReveal} trigger="mount" stagger={0.09}>
          <p className="land-kicker land-hero-kicker"><span /> Inventory for independent retailers</p>
          <h1 id="landing-title">Every shelf,<br /><em>in sync.</em></h1>
          <p className="land-lead">Track shelf stock in real time, know which batches expire next, and record every sale from one workspace.</p>
          <div className="land-hero-actions">
            <SpecularButton className="land-button land-button-dark" href={demoUrl}><Play size={16} aria-hidden="true" /> Launch Live Demo</SpecularButton>
            <SpecularButton className="land-button land-button-outline" href={signupUrl}>Get Started <ArrowUpRight size={17} aria-hidden="true" /></SpecularButton>
          </div>
          <a className="land-explore" href="#features"><ArrowDown size={15} aria-hidden="true" /> Explore ShelfSense</a>
        </FadeContent>
        <DashboardPreview preview={preview} />
      </section>

      <ul className="land-trust" aria-label="ShelfSense at a glance">
        {stats.map(({ icon: Icon, title, detail }) => <li key={title}>
          <span className="land-trust-icon"><Icon size={19} aria-hidden="true" /></span>
          <span><strong>{title}</strong><small>{detail}</small></span>
        </li>)}
      </ul>

      <Features preview={preview} />

      <section className="land-section land-workflow" id="how-it-works">
        <header className="land-section-head">
          <p className="land-kicker">How it works</p>
          <h2>Three steps to know what’s in stock.</h2>
        </header>
        <FadeContent as="ol" className="land-steps" {...mistReveal} stagger={0.1}>
          {steps.map(({ icon: Icon, title, detail }, index) => <li key={title}>
            <div className="land-step-head">
              <span className="land-feature-icon"><Icon size={22} aria-hidden="true" /></span>
              <span className="land-step-number" aria-hidden="true">0{index + 1}</span>
            </div>
            <h3>{title}</h3>
            <p>{detail}</p>
          </li>)}
        </FadeContent>
      </section>

      <FadeContent as="section" className="land-cta" aria-labelledby="land-cta-title" {...mistReveal}>
        <div><h2 id="land-cta-title">Get your shelves in sync.</h2><p>Start with your shop or explore a sample inventory first.</p></div>
        <div className="land-cta-actions">
          <SpecularButton className="land-button land-button-dark" href={signupUrl}>Start Free <ArrowUpRight size={17} aria-hidden="true" /></SpecularButton>
          <SpecularButton className="land-button land-button-outline" href={demoUrl}>Launch Live Demo <ArrowRight size={17} aria-hidden="true" /></SpecularButton>
        </div>
      </FadeContent>
    </main>

    <footer className="land-footer">
      <div className="land-wrap land-footer-content">
        <Brand />
        <nav aria-label="Footer"><ProductLinks /></nav>
        <SpecularButton className="land-github" href="https://github.com/sanika2506/ShelfSense"><Github size={18} aria-hidden="true" /> GitHub <ArrowUpRight size={15} aria-hidden="true" /></SpecularButton>
      </div>
      <div className="land-wrap land-footer-end"><span>© {new Date().getFullYear()} ShelfSense</span><a href="#landing-top">Back to top <ArrowUpRight size={14} aria-hidden="true" /></a></div>
    </footer>
  </div>;
}
