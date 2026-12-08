import { expect, test } from '@playwright/test';

test('the landing mist settles when a section enters view and skips reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const firstFeature = page.locator('.land-feature').first();
  const filter = () => firstFeature.evaluate((element) => getComputedStyle(element).filter);
  expect(await filter()).toBe('none');
  await firstFeature.evaluate((element) => {
    const observer = new MutationObserver(() => {
      if (!element.style.filter.includes('fade-content-mask')) return;
      element.dataset.mistStarted = 'true';
      observer.disconnect();
    });
    observer.observe(element, { attributeFilter: ['style'] });
  });
  await page.getByRole('navigation', { name: 'Product' }).getByRole('link', { name: 'Features' }).click();
  await expect(firstFeature).toHaveAttribute('data-mist-started', 'true');
  await expect.poll(filter).toBe('none');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(firstFeature).toBeAttached();
  await expect(page.locator('filter[id^="fade-content-mask-"]')).toHaveCount(0);
});

test('the landing page exposes its sections and routes at narrow and desktop widths', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const nav = page.getByRole('navigation', { name: 'Product' });
  const header = page.getByRole('banner');
  const heading = page.getByRole('heading', { name: 'Every shelf, in sync.' });
  const preview = page.getByRole('region', { name: 'Live demo preview' });
  await preview.locator('img').evaluate((art) => art.decode());

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    await expect(heading).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Features' })).toBeVisible();
    await expect(preview.getByText('Recent sales')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }

  await nav.getByRole('link', { name: 'Features' }).click();
  await expect(page).toHaveURL(/#features$/);
  await expect.poll(() => header.evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(30);
  await expect(page.getByRole('heading', { name: 'Shop Settings & Audit Logs' })).toBeVisible();
  await nav.getByRole('link', { name: 'How It Works' }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await nav.getByRole('link', { name: 'Live Demo' }).click();
  await expect(page).toHaveURL(/#live-demo$/);
  await expect(preview.getByRole('link', { name: 'Open Demo' })).toHaveAttribute('href', '/app?demo=1');

  await header.getByRole('link', { name: 'Start Free' }).click();
  await expect(page).toHaveURL(/\/app#\/login\?mode=signup$/);
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await header.getByRole('link', { name: 'Log In' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your shop' })).toBeVisible();
});
