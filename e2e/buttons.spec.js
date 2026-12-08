import { expect, test } from '@playwright/test';

test('the shared rim light follows the pointer on links and native buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const demo = page.locator('.land-hero-actions').getByRole('link', { name: 'Try the live demo' });
  const rim = (control, property) => control.evaluate((element, key) =>
    getComputedStyle(element, '::after').getPropertyValue(key), property);
  const bounds = await demo.boundingBox();
  await page.mouse.move(bounds.x + bounds.width - 8, bounds.y + bounds.height / 2);
  await expect.poll(() => rim(demo, '--shine-x')).toBe('100%');
  await expect.poll(() => rim(demo, 'opacity')).toBe('1');
  await page.mouse.move(bounds.x + 8, bounds.y + bounds.height / 2);
  await expect.poll(() => rim(demo, '--shine-x')).toBe('0%');
  await demo.click();
  await expect(page).toHaveURL(/\/app\?demo=1$/);

  const navigation = page.getByRole('navigation', { name: 'Workspace' });
  await navigation.getByRole('link', { name: 'Inventory' }).click();
  await page.getByRole('button', { name: 'Add product', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add product' });
  await expect(dialog.getByRole('button', { name: 'Add product' })).toHaveAttribute('type', 'submit');
  const close = dialog.getByRole('button', { name: 'Close dialog' });
  await expect(close).toHaveClass(/specular-button/);
  await close.click();
  await expect(dialog).toBeHidden();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const addProduct = page.getByRole('button', { name: 'Add product', exact: true });
  await page.mouse.move(5, 5);
  await addProduct.hover({ position: { x: 2, y: 12 } });
  await expect.poll(() => rim(addProduct, '--shine-x')).toBe('14%');

  await navigation.getByRole('link', { name: 'Sales' }).click();
  const remove = page.getByRole('button', { name: 'Remove item 1' });
  await expect(remove).toBeDisabled();
  await expect.poll(() => rim(remove, 'opacity')).toBe('0');
});
