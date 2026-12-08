import { useEffect, useRef } from 'react';

let loading;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Security check unavailable.'));
    script.onerror = () => reject(new Error('Security check unavailable.'));
    document.head.append(script);
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

export default function SignupCaptcha({ siteKey, onToken, onError }) {
  const target = useRef(null);
  useEffect(() => {
    let active = true;
    let widget;
    let turnstile;
    loadTurnstile().then((instance) => {
      if (!active) return;
      turnstile = instance;
      widget = turnstile.render(target.current, {
        sitekey: siteKey, action: 'signup',
        callback: onToken,
        'expired-callback': () => onToken(''),
        'error-callback': () => { onToken(''); onError('The security check failed. Try again.'); },
      });
    }).catch(() => { if (active) onError('Could not load the security check. Reload and try again.'); });
    return () => {
      active = false;
      if (widget) turnstile.remove(widget);
    };
  }, [siteKey, onToken, onError]);
  return <div ref={target} />;
}
