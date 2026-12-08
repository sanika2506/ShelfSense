import { expect, test } from '@playwright/test';

test('demo applies a markdown and explains a reorder', async ({ page }) => {
  await page.goto('/app?demo=1');
  await page.getByRole('button', { name: 'Review markdown' }).click();
  const dialog = page.getByRole('dialog', { name: /Markdown/ });
  await dialog.getByText('Why this?', { exact: true }).click();
  await expect(dialog.getByText(/gives the suggested \d+% markdown/)).toBeVisible();
  await expect(dialog.getByText('Sale price per unit')).toBeVisible();
  await dialog.getByRole('button', { name: 'Apply markdown' }).click();
  await expect(page.getByText('Batch price updated.')).toBeVisible();

  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Reorders' }).click();
  const row = page.getByRole('row', { name: /Besan Ladoo/ });
  await row.getByText('Why this amount?', { exact: true }).click();
  await expect(row.getByText(/base units\/day/)).toBeVisible();
});

test('the cached demo can explain risks, simulate stock, and suggest bundles offline', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL, serviceWorkers: 'allow' });
  try {
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    await page.goto('/app?demo=1');
    await expect(page.getByRole('heading', { name: 'Inventory overview' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
        timeout: 20000,
      })
      .toBe(true);
    expect(consoleErrors).toEqual([]);
    await context.setOffline(true);
    await page.reload();

    const watch = page.locator('.watch-list').getByRole('listitem').first();
    await watch.getByText('Why this?', { exact: true }).click();
    await expect(watch.getByText(/allocated to earlier batches/)).toBeVisible();

    await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Reorders' }).click();
    const simulator = page.getByRole('region', { name: 'Shelf Time Machine' });
    await simulator.getByLabel('Product to project').selectOption({ label: 'Whole Wheat Bread' });
    await simulator.getByRole('slider').fill('3');
    const waste = simulator.getByRole('row', { name: /Expiry cost/ }).getByRole('cell');
    expect(await waste.nth(0).innerText()).toBe(await waste.nth(1).innerText());
    await simulator.getByRole('checkbox', { name: /Apply the suggested/ }).check();
    await expect(waste.nth(1)).not.toHaveText(await waste.nth(0).innerText());
    await simulator.getByRole('checkbox', { name: /Add a promotion/ }).check();

    const reorder = page.getByRole('row', { name: /Besan Ladoo/ });
    await reorder.getByText('Why this amount?', { exact: true }).click();
    await expect(reorder.getByText(/\d lead time \+ \d safety/)).toBeVisible();
    const bundles = page.getByRole('region', { name: 'Smart Bundles' });
    await expect(bundles.getByRole('heading', { name: 'Whole Wheat Bread + Amul Toned Milk' })).toBeVisible();
    await expect(bundles.getByText('Estimated waste reduction').first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  } finally {
    await context.close();
  }
});
