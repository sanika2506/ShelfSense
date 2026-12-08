import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createDemo } from '../src/lib/demo.js';
import { recordDemoSale } from '../src/lib/store.js';

const live = Boolean(process.env.SHELFSENSE_E2E_URL);
const password = `Retail-${randomUUID()}-42!`;
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

async function stubAuth(page, existingEmail) {
  const makeUser = (email) => ({
    id: randomUUID(),
    email,
    app_metadata: { provider: 'email' },
    user_metadata: {},
  });
  let user = existingEmail ? makeUser(existingEmail) : undefined;
  let shop = createDemo();
  const onboarding = {
    show_intro: true,
    samples_enabled: true,
    product_added: false,
    sale_recorded: false,
    expiry_reviewed: false,
  };
  const reply = (route, json, status = 200) => route.fulfill({ status, json, headers: cors });

  await page.route('**/api/signup', (route) => {
    const body = route.request().postDataJSON();
    if (user)
      return reply(
        route,
        { error: 'This email is already registered. Sign in or reset your password.' },
        409,
      );
    user = makeUser(body.email);
    return reply(route, { ok: true }, 201);
  });
  await page.route('https://shelfsense-test.supabase.co/auth/v1/**', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (request.url().includes('/logout')) return route.fulfill({ status: 204, headers: cors });
    if (request.url().includes('/recover')) return reply(route, {});
    const input = request.postDataJSON();
    expect(input).toEqual({ email: user.email, password, gotrue_meta_security: {} });
    const claims = Buffer.from(
      JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
    ).toString('base64url');
    return reply(route, {
      access_token: `eyJhbGciOiJIUzI1NiJ9.${claims}.Zml4dHVyZQ`,
      refresh_token: 'fixture-session',
      expires_in: 3600,
      token_type: 'bearer',
      user,
    });
  });
  await page.route('https://shelfsense-test.supabase.co/rest/v1/**', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const resource = new URL(request.url()).pathname.split('/').at(-1);
    if (resource === 'log_sales') {
      const { p_items, p_source, p_request_id } = request.postDataJSON();
      recordDemoSale(shop, p_items, p_source, p_request_id);
      onboarding.sale_recorded = true;
      return reply(route, null);
    }
    if (resource === 'setup_shop') {
      const { p_action: action } = request.postDataJSON();
      if (action === 'start_fresh') {
        shop = { ...shop, products: [], sales: [], batches: [], events: [] };
        Object.assign(onboarding, { show_intro: false, samples_enabled: false });
      }
      if (action === 'reset_samples') {
        shop = createDemo();
        Object.assign(onboarding, { show_intro: false, samples_enabled: true });
      }
      if (action === 'review_expiry') onboarding.expiry_reviewed = true;
      return reply(route, onboarding);
    }
    return reply(route, resource === 'shop_settings' ? null : shop[resource] || []);
  });
}

test('new signup opens /app within three seconds, loads sample stock, and supports reload and re-login', async ({
  page,
  request,
}) => {
  if (!live) await stubAuth(page);
  if (live) test.setTimeout(90_000);
  const email = `retail-${randomUUID()}@example.test`;
  await page.goto('/app#/login', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const submittedAt = performance.now();
  const redirect = page.waitForURL((url) => url.pathname === '/app' && url.hash === '', {
    timeout: 20_000,
    waitUntil: 'commit',
  });
  await Promise.all([redirect, page.getByRole('button', { name: 'Create account', exact: true }).click()]);
  const elapsedMs = Math.round(performance.now() - submittedAt);
  if (live) console.log(`Signup reached /app in ${elapsedMs} ms.`);
  expect.soft(elapsedMs, 'Time from signup submission to the signed-in workspace').toBeLessThanOrEqual(3000);
  await expect(page.getByText('Welcome to ShelfSense!')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your shop is ready' })).toBeVisible({ timeout: 15000 });
  const sampleStock = page.getByText('Across 18 products');
  await expect(sampleStock).toBeVisible({ timeout: 15000 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(sampleStock).toBeVisible({ timeout: 15000 });
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your shop' })).toBeVisible({ timeout: 15000 });
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(sampleStock).toBeVisible({ timeout: 15000 });
  if (live) {
    const weak = await request.post('/api/signup', { data: { email, password: 'short' } });
    expect(weak.status()).toBe(400);
    expect(await weak.json()).toMatchObject({ code: 'weak_password' });
    const duplicate = await request.post('/api/signup', { data: { email, password } });
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toMatchObject({ code: 'already_registered' });
  }
});

test('start fresh clears samples and Settings restores them', async ({ page }) => {
  test.skip(live, 'Sample reset is tested in an isolated test shop.');
  await stubAuth(page);
  await page.goto('/app#/login');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email address').fill(`retail-${randomUUID()}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.getByRole('button', { name: 'Start fresh' }).click();
  await expect(page.getByText('Across 0 products')).toBeVisible();
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Reset sample data', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset sample data' }).click();
  await expect(page.getByText('Sample data refreshed.')).toBeVisible();
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('Across 18 products')).toBeVisible();
  await page.getByRole('link', { name: 'Check the expiry watchlist' }).click();
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByText('Check the expiry watchlist (completed)')).toBeVisible();
});

test('forgot-password and the browser demo are available from login', async ({ page }) => {
  test.skip(live, 'The recovery request targets a mocked mailer.');
  await stubAuth(page);
  await page.goto('/app#/login');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email address').fill('shop@example.test');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/If this email has an account/)).toBeVisible();
  await page.getByRole('link', { name: 'Try the demo' }).click();
  await expect(page.getByText('Across 18 products')).toBeVisible();
});

test('built app signs in, records a reviewed sale, and opens the expiry watchlist', async ({ page }) => {
  test.skip(live, 'The sale smoke test only writes to the isolated shop fixture.');
  const email = `smoke-${randomUUID()}@example.test`;
  await stubAuth(page, email);
  await page.goto('/app#/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inventory overview' })).toBeVisible();

  const workspace = page.getByRole('navigation', { name: 'Workspace' });
  await workspace.getByRole('link', { name: 'Sales', exact: true }).click();
  await page.getByRole('button', { name: 'Voice entry' }).click();
  await page.getByLabel('Transcript').fill('sold two milk one bread');
  await page.getByRole('button', { name: 'Review items' }).click();
  await expect(page.getByLabel('Quantity 1')).toHaveValue('2');
  await expect(page.getByLabel('Quantity 2')).toHaveValue('1');
  await page.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(page.getByText(/Recorded 3 units/)).toBeVisible();
  await expect(page.getByRole('table').getByRole('row').nth(1)).toContainText('Amul Toned Milk');

  await workspace.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.getByRole('link', { name: 'Check the expiry watchlist' }).click();
  await expect(page).toHaveURL(/#\/inventory\?filter=attention$/);
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
});
