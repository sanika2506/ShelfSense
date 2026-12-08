import { expect, test } from '@playwright/test';

test('workspace markers and labels respond to nearby pointers and follow the route', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/app?demo=1');
  const navigation = page.getByRole('navigation', { name: 'Workspace' });
  const overview = navigation.getByRole('link', { name: 'Overview' });
  const inventory = navigation.getByRole('link', { name: 'Inventory' });
  const sales = navigation.getByRole('link', { name: 'Sales' });
  const offset = (link) => link.locator('.line-sidebar__label').evaluate((label) => {
    const transform = getComputedStyle(label).transform;
    return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m41;
  });
  const markerWidth = () => inventory.locator('.line-sidebar__marker').evaluate((marker) =>
    marker.getBoundingClientRect().width);

  await expect(overview).toHaveAttribute('aria-current', 'page');
  const bounds = await inventory.boundingBox();
  await page.mouse.move(bounds.x + 20, bounds.y + bounds.height / 2);
  await expect.poll(() => offset(inventory)).toBeGreaterThan(12);
  await expect.poll(() => offset(sales)).toBeGreaterThan(2);
  await expect.poll(markerWidth).toBeGreaterThan(22);

  await page.mouse.move(300, bounds.y);
  await expect.poll(() => offset(inventory)).toBe(0);
  await expect.poll(markerWidth).toBeLessThan(14);

  await inventory.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/inventory$/);
  await expect(inventory).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(overview).toHaveAttribute('aria-current', 'page');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await inventory.hover();
  await expect.poll(() => offset(inventory)).toBe(0);
  await expect.poll(markerWidth).toBeLessThan(14);

  await page.setViewportSize({ width: 390, height: 800 });
  await expect(inventory.locator('.line-sidebar__marker')).toBeHidden();
  await inventory.click();
  await expect(page).toHaveURL(/#\/inventory$/);
});
