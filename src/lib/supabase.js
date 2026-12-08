import { createClient } from '@supabase/supabase-js';

export const recoveryCallback = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
  || new URLSearchParams(window.location.search).get('reset') === '1';

export const supabase = __SUPABASE_URL__ && __SUPABASE_KEY__
  ? createClient(__SUPABASE_URL__, __SUPABASE_KEY__, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  : null;

if (supabase && navigator.onLine) {
  const authConnection = document.createElement('link');
  authConnection.rel = 'preconnect';
  authConnection.href = new URL(__SUPABASE_URL__).origin;
  authConnection.crossOrigin = 'anonymous';
  document.head.append(authConnection);
}
