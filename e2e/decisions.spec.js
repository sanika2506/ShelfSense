import { expect, test } from '@playwright/test';

test('demo applies a markdown and explains a reorder', async ({ page }) => {
  await page.goto('/app?demo=1');
  await page.getByRole('button', { name: 'Review markdown' }).click();
  const dialog = page.getByRole('dialog', { name: /Markdown/ });
  await expect(dialog.getByText('Sale price per unit')).toBeVisible();
  await dialog.getByRole('button', { name: 'Apply markdown' }).click();
  await expect(page.getByText('Batch price updated.')).toBeVisible();

  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Reorders' }).click();
  const row = page.getByRole('row', { name: /Besan Ladoo/ });
  await row.getByText('Why this amount?', { exact: true }).click();
  await expect(row.getByText(/base units\/day/)).toBeVisible();
});
