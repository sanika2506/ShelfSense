import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const rules = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('landing and dashboard pass axe and expose daily revenue values', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).withTags(rules).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual(
      [],
    );
  };

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Every shelf, in sync.' })).toBeVisible();
  await check();

  await page.goto('/app?demo=1');
  await expect(page.getByRole('heading', { name: 'Inventory overview' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Revenue over the last seven complete days' })).toBeVisible();
  await page.getByText('View daily revenue data', { exact: true }).click();
  await expect(
    page.getByRole('table', { name: 'Revenue over the last seven complete days' }).getByRole('row'),
  ).toHaveCount(8);
  await check();

  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Reorders' }).click();
  await expect(page.getByRole('heading', { name: 'Smart Bundles' })).toBeVisible();
  await check();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('a 320px inventory page supports keyboard navigation and 44px row actions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/app?demo=1#/inventory');
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  const region = page.getByRole('region', { name: 'Inventory batches table' });
  await region.focus();
  await expect(region).toBeFocused();
  const action = region.getByRole('button', { name: /^Edit .* batch$/ }).first();
  const { width, height } = await action.boundingBox();
  expect(width).toBeGreaterThanOrEqual(44);
  expect(height).toBeGreaterThanOrEqual(44);
});
