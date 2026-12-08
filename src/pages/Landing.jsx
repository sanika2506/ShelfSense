import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Boxes, CalendarClock, ChevronDown,
  CloudSun, Github, IndianRupee, LayoutGrid, Mic, PackagePlus, ReceiptText,
  ShoppingBasket, Sprout, Tag, WifiOff,
} from 'lucide-react';
import SpecularButton from '../components/SpecularButton.jsx';
import { addDays, dateKey, money } from '../lib/dates.js';
import { createDemo } from '../lib/demo.js';
import { demoUrl, loginUrl } from '../lib/entry.js';
import { dailyRates } from '../lib/forecast.js';
import { batchRisks } from '../lib/risk.js';
import './Landing.css';

const repoUrl = 'https://github.com/sanika2506/ShelfSense';
const savedExample = 1500;

const steps = [
  { icon: PackagePlus, label: 'Add your stock', detail: 'Enter products and batches with their expiry dates and unit costs.' },
  { icon: ReceiptText, label: 'Log what sells', detail: 'Record a sale by voice or type it in. ShelfSense deducts from the earliest-expiring sellable batch.' },
  { icon: LayoutGrid, label: 'Act on the forecast', detail: 'Review markdowns and reorder quantities before stock expires or sells out.' },
];

const questions = [
  ['Do I need to create an account?', 'No. The demo opens with sample products, batches, and sales. Sign in when you want to save your own shop data in the cloud.'],
  ['Can I use ShelfSense when the internet goes out?', 'After opening the app once online, you can use the browser demo offline. Cloud inventory sync, live weather, and voice recognition may need an internet connection.'],
  ['Which shops is it for?', 'ShelfSense is for smaller Indian retailers such as kirana shops, bakeries, and dairy counters that buy and sell stock in batches.'],
  ['What makes a reorder suggestion change?', 'ShelfSense starts with recent sales and sellable stock, then accounts for supplier lead time, safety stock, festival events, and weather. Each recommendation shows how it was calculated.'],
];

function Brand() {
  return <a className="land-brand" href="/" aria-label="ShelfSense home">
    <span className="land-brand-icon"><Sprout size={23} strokeWidth={2.2} /></span>
    <span>ShelfSense</span>
  </a>;
}

function DemoLink({ children = 'Try the live demo' }) {
  return <SpecularButton className="land-button land-button-primary" href={demoUrl}>{children}<ArrowUpRight size={18} /></SpecularButton>;
}

function SectionHeading({ eyebrow, title, children }) {
  return <header className="land-section-head">
    <p className="land-kicker">{eyebrow}</p>
    <h2>{title}</h2>
    {children && <p>{children}</p>}
  </header>;
}

function getPreview() {
  const today = dateKey();
  const { products, sales, batches } = createDemo(today);
  const risks = batchRisks(batches, products, dailyRates(sales, today), today);
  const atRisk = risks.filter((batch) => batch.days >= 0 && batch.level !== 'green');
  const priority = atRisk.reduce((best, batch) => (
    !best || batch.atRisk * Number(batch.cost) > best.atRisk * Number(best.cost) ? batch : best
  ), null);
  const revenue = new Map();
  for (const sale of sales) {
    const day = dateKey(sale.sold_at);
    revenue.set(day, (revenue.get(day) || 0) + sale.total);
  }
  const series = Array.from({ length: 7 }, (_, index) => revenue.get(addDays(today, index - 7)) || 0);
  return {
    priority, series,
    stock: batches.reduce((total, batch) => total + batch.qty, 0),
    costAtRisk: atRisk.reduce((total, batch) => total + batch.atRisk * Number(batch.cost), 0),
  };
}

function DashboardPreview({ preview }) {
  const surface = useRef(null);
  const tallest = Math.max(...preview.series);
  const { priority } = preview;
  function lean(event) {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    surface.current.style.setProperty('--preview-x', `${((event.clientX - rect.left) / rect.width - 0.5) * 10}px`);
    surface.current.style.setProperty('--preview-y', `${((event.clientY - rect.top) / rect.height - 0.5) * 8}px`);
  }
  function reset() {
    surface.current.style.removeProperty('--preview-x');
    surface.current.style.removeProperty('--preview-y');
  }
  return <div className="land-preview" onPointerMove={lean} onPointerLeave={reset}>
    <div className="land-preview-surface" ref={surface}>
      <div className="land-preview-header">
        <span className="land-preview-logo"><Sprout size={22} /></span>
        <div><strong>Corner Shop</strong><small>Sample workspace</small></div>
        <span className="land-preview-live"><span /> Today</span>
      </div>
      <div className="land-preview-metrics">
        <div><small><Boxes size={15} /> Sellable stock</small><strong>{preview.stock} <span>units</span></strong></div>
        <div><small><IndianRupee size={15} /> Stock cost at risk</small><strong>{money(Math.round(preview.costAtRisk))}</strong></div>
      </div>
      <div className="land-preview-chart">
        <div><strong>Sales activity</strong><small>Last 7 days</small></div>
        <div className="land-preview-bars" role="img" aria-label="Seven days of sample revenue, with a weekend peak">
          {preview.series.map((amount, index) => <span key={index} style={{ '--bar': `${amount / tallest * 100}%` }} />)}
        </div>
      </div>
      {priority && <div className="land-priority">
        <div className="land-priority-main">
          <span className="land-priority-icon"><CalendarClock size={21} /></span>
          <div><strong>{priority.product.name}</strong>
            <small>{priority.days ? `Expires in ${priority.days} ${priority.days === 1 ? 'day' : 'days'}` : 'Expires today'}</small></div>
        </div>
        <span className="land-priority-tag"><Tag size={15} /> {priority.discount}% markdown</span>
      </div>}
    </div>
  </div>;
}

function SavingsCounter({ total }) {
  const [amount, setAmount] = useState(total);
  const value = useRef(null);
  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const element = value.current;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const animate = (now) => {
        const progress = Math.min(1, (now - start) / 650);
        setAmount(Math.round(total * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [total]);
  return <span className="land-savings-value" ref={value}>
    <span aria-hidden="true">{money(amount)}</span><span className="sr-only">{money(total)}</span>
  </span>;
}

export default function Landing() {
  const [preview] = useState(getPreview);
  return <div className="landing">
    <a className="land-skip" href="#landing-main">Skip to content</a>
    <header className="land-header land-wrap">
      <Brand />
      <nav className="land-nav" aria-label="ShelfSense product">
        <a href="#how-it-works">How it works</a><a href="#features">Features</a><a href="#faq">FAQ</a>
      </nav>
      <div className="land-header-actions">
        <SpecularButton className="land-sign-in" href={loginUrl}>Sign in</SpecularButton><DemoLink>Try the demo</DemoLink>
      </div>
    </header>

    <main id="landing-main" className="land-wrap">
      <section className="land-hero" aria-labelledby="landing-title">
        <div className="land-hero-copy">
          <p className="land-hero-kicker"><span /> Inventory copilot for Indian shops</p>
          <h1 id="landing-title">Stop losing money to <em>expired stock.</em></h1>
          <p className="land-lead">See what to sell first, when to mark it down, and what to reorder before you run out.</p>
          <div className="land-hero-actions"><DemoLink /><SpecularButton className="land-button land-button-outline" href={loginUrl}>Sign in <ArrowRight size={17} /></SpecularButton></div>
          <p className="land-hero-note">Explore a stocked shop with sample sales. No account required.</p>
        </div>
        <DashboardPreview preview={preview} />
      </section>

      <ul className="land-trust" aria-label="ShelfSense at a glance">
        <li><WifiOff size={20} /><span><strong>Works offline</strong><small>Demo available after the first load</small></span></li>
        <li><Mic size={20} /><span><strong>Voice sales entry</strong><small>Say what you sold and review the draft</small></span></li>
        <li><ShoppingBasket size={20} /><span><strong>Built for Indian retail</strong><small>Kirana shops, bakeries, and dairy counters</small></span></li>
      </ul>

      <section className="land-section" id="how-it-works">
        <SectionHeading eyebrow="How it works" title="From stockroom to checkout." />
        <ol className="land-steps">
          {steps.map(({ icon: Icon, label, detail }) => <li className="land-card" key={label}>
            <span className="land-feature-icon"><Icon size={23} /></span><h3>{label}</h3><p>{detail}</p>
          </li>)}
        </ol>
      </section>

      <section className="land-section" id="features">
        <SectionHeading eyebrow="Features" title="Know which shelves need you today." />
        <div className="land-features">
          <article className="land-card land-feature-large land-feature-dark">
            <span className="land-feature-icon"><CalendarClock size={23} /></span>
            <h3>Expiry radar</h3><p>Spot at-risk batches and preview a markdown against your break-even price.</p>
            <div className="land-feature-sample"><span>Whole Wheat Bread</span><span><span className="land-expiry-dot" /> Expires tomorrow</span></div>
          </article>
          <article className="land-card land-feature-large land-feature-cream">
            <span className="land-feature-icon"><BarChart3 size={23} /></span>
            <h3>Smart reorders</h3><p>Order against recent sales, supplier lead times, and the stock you can still sell.</p>
            <div className="land-feature-sample"><span>Suggested order</span><span>Includes a two-day buffer</span></div>
          </article>
          <article className="land-card">
            <span className="land-feature-icon"><Mic size={22} /></span><h3>Voice sales</h3>
            <p>Start with “sold two milk, one bread” and review each item before confirming.</p>
          </article>
          <article className="land-card">
            <span className="land-feature-icon"><CloudSun size={22} /></span><h3>Festival and weather signals</h3>
            <p>Adjust demand for holidays, hot days, rain, and your own promotions.</p>
          </article>
          <article className="land-card">
            <span className="land-feature-icon"><WifiOff size={22} /></span><h3>Installable web app</h3>
            <p>Keep the demo on your device and reopen it even when the shop loses internet.</p>
          </article>
        </div>
      </section>

      <section className="land-savings" aria-labelledby="land-savings-title">
        <div>
          <p className="land-kicker">Illustrative weekly example</p>
          <h2 id="land-savings-title">What earlier markdowns could save.</h2>
          <SavingsCounter total={savedExample} />
          <p>Less stock written off in this example. Actual savings depend on what sells after a markdown.</p>
        </div>
        <div className="land-comparison">
          <div><span>Before</span><strong>{money(2400)}</strong><progress max="2400" value="2400" aria-label="Before, 2400 rupees written off" /></div>
          <div><span>After</span><strong>{money(2400 - savedExample)}</strong><progress max="2400" value={2400 - savedExample} aria-label="After, 900 rupees written off" /></div>
          <small>Value of stock written off</small>
        </div>
      </section>

      <section className="land-section land-faq" id="faq">
        <SectionHeading eyebrow="FAQ" title="Before you get started." />
        <div className="land-questions">{questions.map(([question, answer]) => <details key={question}>
          <SpecularButton as="summary">{question}<ChevronDown size={20} /></SpecularButton><p>{answer}</p>
        </details>)}</div>
      </section>

      <section className="land-cta" aria-labelledby="land-cta-title">
        <div><h2 id="land-cta-title">Put your stock to work.</h2><p>Open the demo and review your first expiry alert.</p></div>
        <DemoLink />
      </section>
    </main>

    <footer className="land-footer">
      <div className="land-wrap land-footer-content">
        <div><Brand /><p>Inventory tools for independent retailers.</p></div>
        <nav aria-label="Footer">
          <a href="#features">Features</a><a href="#faq">FAQ</a><a href={demoUrl}>Demo</a><a href={loginUrl}>Sign in</a>
        </nav>
        <SpecularButton className="land-github" href={repoUrl}><Github size={19} /> GitHub <ArrowUpRight size={15} /></SpecularButton>
      </div>
      <div className="land-wrap land-footer-end"><span>© {new Date().getFullYear()} ShelfSense</span><a href="#landing-title">Back to top <ArrowDown size={14} /></a></div>
    </footer>
  </div>;
}
