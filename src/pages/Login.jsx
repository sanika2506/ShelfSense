import { useState } from 'react';
import { ArrowRight, Boxes, ChartNoAxesCombined, Mic, Sprout } from 'lucide-react';
import { Brand } from '../components/Navbar.jsx';
import { Button, Message } from '../components/UI.jsx';
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../lib/store.js';
import { demoUrl } from '../lib/entry.js';

export default function Login() {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function authenticate(event) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    setNotice('');
    const form = new FormData(event.currentTarget);
    const email = form.get('email').trim();
    const password = form.get('password');
    try {
      const result = signup ? unwrap(await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: window.location.origin },
      })) : unwrap(await supabase.auth.signInWithPassword({ email, password }));
      if (result.session) location.hash = '/dashboard';
      else setNotice('Check your email for the confirmation link.');
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return <main className="login-page">
    <section className="login-intro">
      <Brand />
      <div className="login-pitch">
        <div className="login-logo"><Sprout size={42} /></div>
        <h1>Keep good stock<br /> <em>moving.</em></h1>
        <p>Plan your next order, sell the oldest stock first, and see what might expire before it does.</p>
        <ul><li><Boxes size={18} /> Catch expiry risks early</li><li><Mic size={18} /> Log sales with your voice</li>
          <li><ChartNoAxesCombined size={18} /> Forecast around events and weather</li></ul>
      </div>
    </section>
    <section className="login-form-panel">
      <div className="login-form-wrap">
        <h2>{signup ? 'Create your account' : 'Sign in to your shop'}</h2>
        <p>Use your email to access your inventory and sales.</p>
        {!supabase && <Message kind="notice">Email sign-in needs a configured Supabase project. The interactive demo is ready to use.</Message>}
        <form className="edit-form" onSubmit={authenticate}>
          <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" minLength={6} autoComplete={signup ? 'new-password' : 'current-password'} required /></label>
          <Message>{error}</Message><Message kind="success">{notice}</Message>
          <Button type="submit" disabled={busy || !supabase}>{busy ? 'Connecting…' : signup ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></Button>
        </form>
        {supabase && <button type="button" className="text-link" disabled={busy} onClick={() => { setSignup(!signup); setError(''); setNotice(''); }}>
          {signup ? 'I already have an account' : 'Create an account'}
        </button>}
        <div className="login-demo"><a className="button secondary" href={demoUrl}>Open the demo <ArrowRight size={17} /></a></div>
      </div>
    </section>
  </main>;
}
