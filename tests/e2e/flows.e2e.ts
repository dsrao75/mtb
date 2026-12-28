import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fillExample, results } from './helpers';

test('search visitor: homepage search finds a synonym and Enter opens it', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('searchbox', { name: 'Search for a material calculator' });
  await box.click();
  await page.keyboard.type('sheetrock');
  await expect(page.getByRole('link', { name: /Drywall Calculator/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tools\/drywall\/$/);
});

test('site discovery: directory search and category filter', async ({ page }) => {
  await page.goto('/tools/');
  await page.getByRole('button', { name: 'Landscaping' }).click();
  await expect(page.getByText('2 calculators in Landscaping')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search calculators' }).fill('zzzz');
  await expect(page.getByText('No calculators match')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByText('20 calculators', { exact: true }).last()).toBeVisible();
});

test('error and recovery: invalid input shows an inline message; correcting it recalculates', async ({ page }) => {
  await page.goto('/tools/drywall/');
  await fillExample(page);
  const area = page.locator('#mt-13-totalArea');
  await area.fill('-5');
  await expect(page.locator('#mt-13-totalArea-error')).toContainText('cannot be negative');
  await expect(results(page).getByRole('alert')).toBeVisible();
  await expect(results(page)).not.toContainText('Sheets to buy');
  await area.fill('320');
  await expect(results(page)).toContainText('Sheets to buy');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(results(page)).toContainText('Enter your numbers');
});

test('unknown price: quantity still shown, cost marked missing', async ({ page }) => {
  await page.goto('/tools/grout/');
  await fillExample(page);
  await page.locator('#mt-19-price').fill('');
  await expect(results(page)).toContainText('Bags to buy');
  await expect(results(page)).toContainText('Add a price per bag');
});

test('CSV export escapes spreadsheet formulas', async ({ page }) => {
  await page.goto('/tools/insulation/');
  await fillExample(page);
  await page.locator('#mt-17-productLabel').fill('=HYPERLINK("http://x","y")');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const csv = readFileSync(await (await download).path(), 'utf8');
  expect(csv).toContain(`"'=HYPERLINK(""http://x"",""y"")"`);
  expect(csv).not.toMatch(/(^|,)"=HYPERLINK/m);
});

test('print view hides navigation and controls and shows the report', async ({ page }) => {
  await page.goto('/tools/paint/');
  await fillExample(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header').first()).toBeHidden();
  await expect(page.getByRole('button', { name: 'Fill example' })).toBeHidden();
  await expect(page.locator('.print-only')).toBeVisible();
  await expect(page.locator('.print-only')).toContainText('Buy 3 containers of paint');
});

test('units: switching gravel to metric converts values and keeps the cost', async ({ page }) => {
  await page.goto('/tools/gravel/');
  await fillExample(page);
  await expect(results(page)).toContainText('$56.25');
  await page.locator('summary', { hasText: 'Change units or currency' }).click();
  await page.locator('#mt-15-system').selectOption('metric');
  await expect(page.locator('#mt-15-area')).toHaveValue('9.290304');
  await expect(results(page)).toContainText('1,133.9809 kg');
  await expect(results(page)).toContainText('$56.25');
});

test('units: switching paint to litres keeps the same containers', async ({ page }) => {
  await page.goto('/tools/paint/');
  await fillExample(page);
  await page.locator('#mt-11-liquid').selectOption('L');
  await expect(page.locator('#mt-11-container')).toHaveValue('3.78541178');
  await expect(results(page)).toContainText('Containers to buy');
  await expect(results(page)).toContainText('$135.00');
});

test('number lists: add and remove a door on the trim calculator', async ({ page }) => {
  await page.goto('/tools/baseboard-trim/');
  await fillExample(page);
  await page.getByRole('button', { name: '+ Add a door or gap' }).click();
  await page.locator('#mt-16-doors-1-value').fill('3');
  await expect(results(page)).toContainText('44 ft');
  await page.getByRole('button', { name: 'Remove door or gap 2' }).click();
  await expect(results(page)).toContainText('47 ft');
});

test('openings: result waits for the "fit and do not overlap" confirmation; it lapses when a size changes', async ({ page }) => {
  await page.goto('/tools/drywall/');
  await fillExample(page);
  await page.locator('label', { hasText: 'Measure walls' }).click();
  await page.locator('#mt-13-rooms-0-length').fill('20');
  await page.locator('#mt-13-rooms-0-width').fill('10');
  await page.getByRole('button', { name: '+ Add opening' }).click();
  await page.locator('#mt-13-rooms-0-exclusions-0-length').fill('3');
  await page.locator('#mt-13-rooms-0-exclusions-0-width').fill('7');
  await page.getByRole('button', { name: '+ Add opening' }).click();
  await page.locator('#mt-13-rooms-0-exclusions-1-length').fill('4');
  await page.locator('#mt-13-rooms-0-exclusions-1-width').fill('3');
  await expect(results(page)).not.toContainText('Sheets to buy');
  const confirm = page.getByRole('checkbox', { name: 'These openings sit inside the wall and do not overlap' });
  await confirm.check();
  await expect(results(page)).toContainText('167 ft²');
  await page.locator('#mt-13-rooms-0-exclusions-1-width').fill('4');
  await expect(confirm).not.toBeChecked();
  await expect(page.getByText('A size changed.')).toBeVisible();
  await expect(results(page)).not.toContainText('Sheets to buy');
});
