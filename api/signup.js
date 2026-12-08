import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { createClient } from '@supabase/supabase-js';

const duplicateCodes = new Set(['email_exists', 'user_already_exists', '23505']);
const createAdmin = (url, key) => createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function respond(response, status, body) {
  response.setHeader('Cache-Control', 'no-store');
  return response.status(status).json(body);
}

function readSignup(body) {
  const input = typeof body === 'string' ? JSON.parse(body) : body;
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  return { email, password, captcha: input?.captchaToken };
}

function clientIp(request, env) {
  // Vercel supplies this header itself, including when a proxy sends X-Forwarded-For.
  const address = env.VERCEL === '1'
    ? request.headers['x-vercel-forwarded-for']
    : request.socket?.remoteAddress;
  if (typeof address !== 'string') return null;
  const normalized = address.trim().replace(/^::ffff:/i, '');
  const version = isIP(normalized);
  if (version === 4) return normalized;
  return version === 6 ? new URL(`http://[${normalized}]`).hostname : null;
}

async function verifyCaptcha(token, ip, hostname, secret, verify) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const result = await verify('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: ip.replace(/^\[|\]$/g, '') }),
    signal: AbortSignal.timeout(4000),
  });
  if (!result.ok) throw new Error('CAPTCHA provider unavailable');
  const answer = await result.json();
  return answer.success === true && answer.action === 'signup' && answer.hostname === hostname;
}

export function makeSignupHandler({ env = process.env, admin = createAdmin, verify = fetch } = {}) {
  return async function signup(request, response) {
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return respond(response, 405, { error: 'Use POST to create an account.' });
    }
    if (request.headers.origin) {
      let allowed = false;
      try { allowed = new URL(request.headers.origin).host === request.headers.host; } catch { /* invalid origin */ }
      if (!allowed) return respond(response, 403, { error: 'Use the ShelfSense sign-up page.' });
    }
    if (!request.headers['content-type']?.toLowerCase().startsWith('application/json')) {
      return respond(response, 415, { error: 'Send sign-up details as JSON.' });
    }
    if (Number(request.headers['content-length']) > 8192) return respond(response, 413, { error: 'Sign-up details are too long.' });

    let details;
    try { details = readSignup(request.body); }
    catch { return respond(response, 400, { error: 'Invalid sign-up details.' }); }
    const { email, password, captcha } = details;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || email.split('@')[0].length > 64) {
      return respond(response, 400, { code: 'invalid_email', error: 'Enter a valid email address.' });
    }
    if ([...password].length < 8 || !password.trim() || Buffer.byteLength(password) > 72) {
      return respond(response, 400, { code: 'weak_password', error: 'Use at least 8 characters and at most 72 bytes for your password.' });
    }

    const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const ip = clientIp(request, env);
    if (!url || !key || !ip || env.SIGNUP_REQUIRE_EMAIL_CONFIRMATION === 'true') {
      return respond(response, 503, { error: 'Instant sign-up is unavailable. Try the demo or sign in to an existing account.' });
    }

    try {
      const client = admin(url, key);
      const ipKey = createHmac('sha256', key).update(ip).digest('hex');
      const { data: retryAfter, error: rateError } = await client.rpc('consume_signup_attempt', { p_ip_key: ipKey });
      if (rateError || !Number.isInteger(retryAfter) || retryAfter < 0) throw new Error('Rate limit unavailable');
      if (retryAfter > 0) {
        response.setHeader('Retry-After', String(retryAfter));
        return respond(response, 429, { code: 'rate_limited', error: 'Too many sign-up attempts. Try again later.' });
      }
      if (env.TURNSTILE_SECRET_KEY) {
        const hostname = env.TURNSTILE_HOSTNAME || new URL(`https://${request.headers.host}`).hostname;
        if (!await verifyCaptcha(captcha, ip, hostname, env.TURNSTILE_SECRET_KEY, verify)) {
          return respond(response, 400, { code: 'captcha_failed', error: 'Complete the security check and try again.' });
        }
      }

      const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true });
      if (error && duplicateCodes.has(error.code)) {
        return respond(response, 409, { code: 'already_registered', error: 'This email is already registered. Sign in or reset your password.' });
      }
      if (error?.code === 'weak_password') {
        return respond(response, 400, { code: 'weak_password', error: 'Choose a stronger password that meets the account password rules.' });
      }
      if (error?.code === 'email_address_invalid' || error?.code === 'validation_failed') {
        return respond(response, 400, { code: 'invalid_signup', error: 'Check your email address and password and try again.' });
      }
      if (error || !data?.user) throw new Error('Account creation failed');
      return respond(response, 201, { ok: true });
    } catch {
      return respond(response, 503, { error: 'Sign-up is temporarily unavailable. Try again shortly.' });
    }
  };
}

export default makeSignupHandler();
