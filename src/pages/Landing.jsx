import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Bell,
  Cloud,
  Github,
  Layers3,
  PackagePlus,
  Play,
  ReceiptText,
  Sprout,
} from 'lucide-react';
import FadeContent from '../components/FadeContent.jsx';
import SpecularButton from '../components/SpecularButton.jsx';
import DashboardPreview from '../components/landing/DashboardPreview.jsx';
import Features from '../components/landing/Features.jsx';
import { mistReveal } from '../components/landing/reveal.js';
import { demoUrl, loginUrl, signupUrl } from '../lib/entry.js';
import { getPreview } from '../lib/landingPreview.js';
import './Landing.css';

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
  {
    icon: PackagePlus,
    title: 'Add your stock',
    detail: 'Enter products and batches with quantities, costs, and expiry dates.',
  },
  {
    icon: AudioLines,
    title: 'Record what sells',
    detail: 'Log a sale by voice or by hand. ShelfSense deducts the oldest sellable stock first.',
  },
  {
    icon: Bell,
    title: 'Act on the signals',
    detail: 'Check what’s running low, what expires soon, and how much to reorder.',
  },
];

function Brand() {
  return (
    <a className="land-brand" href="/" aria-label="ShelfSense home">
      <span className="land-brand-icon">
        <Sprout size={20} strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span>
        ShelfSense<span className="land-brand-dot">.</span>
      </span>
    </a>
  );
}

function ProductLinks() {
  return links.map(([label, href]) => (
    <a href={href} key={href}>
      {label}
    </a>
  ));
}

export default function Landing() {
  const [preview] = useState(getPreview);
  return (
    <div className="landing" id="landing-top">
      <a className="land-skip" href="#landing-main">
        Skip to content
      </a>
      <header className="land-header land-wrap">
        <Brand />
        <nav className="land-nav" aria-label="Product">
          <ProductLinks />
        </nav>
        <div className="land-header-actions">
          <SpecularButton className="land-login" href={loginUrl}>
            Log In
          </SpecularButton>
          <SpecularButton className="land-button land-button-primary" href={signupUrl}>
            Start Free <ArrowUpRight size={14} aria-hidden="true" />
          </SpecularButton>
        </div>
      </header>

      <main id="landing-main" className="land-wrap" tabIndex={-1}>
        <section className="land-hero" aria-labelledby="landing-title">
          <FadeContent className="land-hero-copy" {...mistReveal} trigger="mount" stagger={0.09}>
            <p className="land-kicker land-hero-kicker">
              <span /> Inventory for independent retailers
            </p>
            <h1 id="landing-title">
              Every shelf,
              <br />
              <em>in sync.</em>
            </h1>
            <p className="land-lead">
              Track shelf stock in real time, know which batches expire next, and record every sale from one
              workspace.
            </p>
            <div className="land-hero-actions">
              <SpecularButton className="land-button land-button-dark" href={demoUrl}>
                <Play size={16} aria-hidden="true" /> Launch Live Demo
              </SpecularButton>
              <SpecularButton className="land-button land-button-outline" href={signupUrl}>
                Get Started <ArrowUpRight size={17} aria-hidden="true" />
              </SpecularButton>
            </div>
            <a className="land-explore" href="#features">
              <ArrowDown size={15} aria-hidden="true" /> Explore ShelfSense
            </a>
          </FadeContent>
          <DashboardPreview preview={preview} />
        </section>

        <ul className="land-trust" aria-label="ShelfSense at a glance">
          {stats.map(({ icon: Icon, title, detail }) => (
            <li key={title}>
              <span className="land-trust-icon">
                <Icon size={19} aria-hidden="true" />
              </span>
              <span>
                <strong>{title}</strong>
                <small>{detail}</small>
              </span>
            </li>
          ))}
        </ul>

        <Features preview={preview} />

        <section className="land-section land-workflow" id="how-it-works">
          <header className="land-section-head">
            <p className="land-kicker">How it works</p>
            <h2>Three steps to know what’s in stock.</h2>
          </header>
          <FadeContent as="ol" className="land-steps" {...mistReveal} stagger={0.1}>
            {steps.map(({ icon: Icon, title, detail }, index) => (
              <li key={title}>
                <div className="land-step-head">
                  <span className="land-feature-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="land-step-number" aria-hidden="true">
                    0{index + 1}
                  </span>
                </div>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </FadeContent>
        </section>

        <FadeContent as="section" className="land-cta" aria-labelledby="land-cta-title" {...mistReveal}>
          <div>
            <h2 id="land-cta-title">Get your shelves in sync.</h2>
            <p>Start with your shop or explore a sample inventory first.</p>
          </div>
          <div className="land-cta-actions">
            <SpecularButton className="land-button land-button-dark" href={signupUrl}>
              Start Free <ArrowUpRight size={17} aria-hidden="true" />
            </SpecularButton>
            <SpecularButton className="land-button land-button-outline" href={demoUrl}>
              Launch Live Demo <ArrowRight size={17} aria-hidden="true" />
            </SpecularButton>
          </div>
        </FadeContent>
      </main>

      <footer className="land-footer">
        <div className="land-wrap land-footer-content">
          <Brand />
          <nav aria-label="Footer">
            <ProductLinks />
          </nav>
          <SpecularButton className="land-github" href="https://github.com/sanika2506/ShelfSense">
            <Github size={18} aria-hidden="true" /> GitHub <ArrowUpRight size={15} aria-hidden="true" />
          </SpecularButton>
        </div>
        <div className="land-wrap land-footer-end">
          <span>© {new Date().getFullYear()} ShelfSense</span>
          <a href="#landing-top">
            Back to top <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
