import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeSignupHandler } from '../api/signup.js';
import { assertBrowserEnvironment, assertNoClientSecrets } from '../scripts/client-secret-check.js';

function fixture({ hoursRemaining = 0, userError, extraEnv, verify } = {}) {
  const calls = [];
  const env = {
    VERCEL: '1', SUPABASE_URL: 'https://shelfsense.example', SUPABASE_SERVICE_ROLE_KEY: 'test-runtime-key', ...extraEnv,
  };
  const handler = makeSignupHandler({ env, verify, admin: () => ({
    rpc(name, body) {
      calls.push({ name, body });
      return { data: hoursRemaining };
    },
    auth: { admin: { createUser(details) {
      calls.push(details);
      return userError ? { error: userError } : { data: { user: { id: 'private-user-id' } } };
    } } },
  }) });
  async function send(body, headers = {}) {
    const result = { headers: {} };
    await handler({
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'shelfsense.example', 'x-vercel-forwarded-for': '192.0.2.6', ...headers },
      body,
    }, {
      setHeader(name, value) { result.headers[name] = value; },
      status(code) { result.status = code; return this; },
      json(value) { result.body = value; },
    });
    return result;
  }
  return { calls, send };
}

const account = { email: '  Example@Example.test  ', password: 'inventory-42' };

test('server signup normalizes the email, auto-confirms, and returns no account details', async () => {
  const { calls, send } = fixture();
  const first = await send(account, { 'x-forwarded-for': '198.51.100.1' });
  await send(account, { 'x-forwarded-for': '198.51.100.2' });
  assert.equal(first.status, 201);
  assert.deepEqual(first.body, { ok: true });
  assert.equal(calls[0].name, 'consume_signup_attempt');
  assert.match(calls[0].body.p_ip_key, /^[a-f0-9]{64}$/);
  assert.equal(calls[0].body.p_ip_key, calls[2].body.p_ip_key);
  assert.deepEqual(calls[1], { email: 'example@example.test', password: account.password, email_confirm: true });
});

test('server signup rejects weak passwords, invalid addresses, and cross-origin browser requests', async () => {
  const { calls, send } = fixture();
  assert.equal((await send({ ...account, password: 'short' })).body.code, 'weak_password');
  assert.equal((await send({ ...account, email: 'no-domain' })).body.code, 'invalid_email');
  assert.equal((await send(account, { origin: 'https://foreign.example' })).status, 403);
  assert.deepEqual(calls, []);
});

test('duplicate users get a conflict and no private upstream error details', async () => {
  const { send } = fixture({ userError: { code: 'email_exists', message: 'private-user-id in upstream error' } });
  const result = await send(account);
  assert.equal(result.status, 409);
  assert.equal(result.body.code, 'already_registered');
  assert(!JSON.stringify(result).includes('private-user-id'));
});

test('over-limit signups receive Retry-After and never call user creation', async () => {
  const { calls, send } = fixture({ hoursRemaining: 2700 });
  const result = await send(account);
  assert.equal(result.status, 429);
  assert.equal(result.headers['Retry-After'], '2700');
  assert.equal(calls.length, 1);
});

test('CAPTCHA is optional and enforces the signup action and hostname when enabled', async () => {
  const extraEnv = { TURNSTILE_SECRET_KEY: 'test-captcha-server-value' };
  const { calls, send } = fixture({
    extraEnv,
    verify: async (_url, { body }) => ({
      ok: true, json: async () => ({
        success: true, hostname: 'shelfsense.example', action: body.get('response') === 'valid' ? 'signup' : 'other',
      }),
    }),
  });
  assert.equal((await send(account)).body.code, 'captcha_failed');
  assert.equal((await send({ ...account, captchaToken: 'wrong-action' })).status, 400);
  assert.equal((await send({ ...account, captchaToken: 'valid' })).status, 201);
  assert.equal(calls.length, 4);
});

test('client build guard rejects leaked credentials and permits public keys', () => {
  assert.throws(() => assertBrowserEnvironment({ VITE_SUPABASE_SERVICE_ROLE_KEY: 'wrong-place' }), /VITE_/);
  assert.doesNotThrow(() => assertBrowserEnvironment({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' }));
  const secret = 'test-server-secret-for-scanning';
  assert.throws(() => assertNoClientSecrets(`export default "${secret}"`, { SUPABASE_SERVICE_ROLE_KEY: secret }), /server-only/);
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url') + '.signature';
  assert.throws(() => assertNoClientSecrets(jwt, {}), /server-only/);
  assert.doesNotThrow(() => assertNoClientSecrets('const key = "sb_publishable_browser_key";', {}));
});
