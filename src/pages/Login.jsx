import { useRef, useState } from 'react';
import { ArrowRight, Boxes, ChartNoAxesCombined, Mic, Sprout } from 'lucide-react';
import { Brand } from '../components/Navbar.jsx';
import SignupCaptcha from '../components/SignupCaptcha.jsx';
import SpecularButton from '../components/SpecularButton.jsx';
import { Button, Message } from '../components/UI.jsx';
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../lib/store.js';
import { demoUrl } from '../lib/entry.js';

const captchaSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const titles = {
  login: 'Sign in to your shop', signup: 'Create your account',
  forgot: 'Reset your password', recovery: 'Choose a new password',
};
const submit = { login: 'Sign in', signup: 'Create account', forgot: 'Send reset link', recovery: 'Update password' };

async function createAccount(email, password, captchaToken) {
  const response = await fetch('/api/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, captchaToken }),
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json().catch(() => null);
  if (response.status !== 201 || result?.ok !== true) {
    throw new Error(result?.error || 'Instant sign-up is unavailable. Try again shortly or open the demo.');
  }
}

export default function Login({ onAccess, initialMode = 'login', recovery = false, hasRecoverySession = false }) {
  const [formMode, setFormMode] = useState(recovery && !hasRecoverySession ? 'forgot' : initialMode);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaAttempt, setCaptchaAttempt] = useState(0);
  const pending = useRef(false);
  const mode = recovery && hasRecoverySession ? 'recovery' : formMode;
  const signup = mode === 'signup';
  const forgot = mode === 'forgot';

  function selectMode(next, message = '') {
    setFormMode(next);
    setError(message);
    setNotice('');
    setCaptchaToken('');
  }

  async function authenticate(event) {
    event.preventDefault();
    if (!supabase || pending.current) return;
    const form = new FormData(event.currentTarget);
    const address = email.trim().toLowerCase();
    const password = form.get('password');
    let created = false;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: window.location.origin });
        // A reset request does not disclose which addresses have an account.
        if (error?.status >= 500 || error?.status === 429) throw error;
        setNotice('If this email has an account, a password reset link will arrive shortly.');
        return;
      }
      if (mode === 'recovery') {
        unwrap(await supabase.auth.updateUser({ password }));
        onAccess('Password updated.');
        return;
      }
      if (signup) {
        await createAccount(address, password, captchaToken);
        created = true;
      }
      const result = unwrap(await supabase.auth.signInWithPassword({ email: address, password }));
      if (!result.session) throw new Error('Could not start your session. Please sign in again.');
      onAccess(signup ? 'Welcome to ShelfSense!' : '');
    } catch (failure) {
      if (created) selectMode('login', 'Your account was created. Sign in with the same password to continue.');
      else setError(failure.name === 'TimeoutError' ? 'The request timed out. Please try again.' : failure.message);
      if (signup && captchaSiteKey) {
        setCaptchaToken('');
        setCaptchaAttempt((number) => number + 1);
      }
    } finally {
      pending.current = false;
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
        <h2>{titles[mode]}</h2>
        <p>{forgot ? 'Enter the email address for your shop.' : mode === 'recovery'
          ? 'Use at least eight characters for your new password.' : 'Use your email to access your inventory and sales.'}</p>
        {!supabase && <Message kind="notice">Email sign-in needs a configured Supabase project. The interactive demo is ready to use.</Message>}
        <form className="edit-form" onSubmit={authenticate}>
          {mode !== 'recovery' && <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email"
            value={email} onChange={(event) => setEmail(event.target.value)} required /></label>}
          {!forgot && <label key={mode}>{mode === 'recovery' ? 'New password' : 'Password'}
            <input name="password" type="password" minLength={mode === 'login' ? undefined : 8}
              maxLength={mode === 'login' ? undefined : 72} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              aria-describedby={signup ? 'signup-password-hint' : undefined} required /></label>}
          {signup && <small id="signup-password-hint" className="muted">At least 8 characters</small>}
          {signup && captchaSiteKey && <SignupCaptcha key={captchaAttempt} siteKey={captchaSiteKey} onToken={setCaptchaToken} onError={setError} />}
          <Message>{error}</Message><Message kind="success">{notice}</Message>
          <Button type="submit" disabled={busy || !supabase || Boolean(signup && captchaSiteKey && !captchaToken)}>
            {busy ? 'Working…' : submit[mode]} <ArrowRight size={17} />
          </Button>
        </form>
        {supabase && mode === 'login' && <>
          <SpecularButton className="text-link" disabled={busy} onClick={() => selectMode('signup')}>Create an account</SpecularButton>
          <SpecularButton className="text-link" disabled={busy} onClick={() => selectMode('forgot')}>Forgot password?</SpecularButton>
        </>}
        {(signup || forgot) && <SpecularButton className="text-link" disabled={busy}
          onClick={() => selectMode('login')}>Back to sign in</SpecularButton>}
        <div className="login-demo"><Button variant="secondary" href={demoUrl}>Try the demo <ArrowRight size={17} /></Button></div>
      </div>
    </section>
  </main>;
}
