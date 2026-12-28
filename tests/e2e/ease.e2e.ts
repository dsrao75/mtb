import { test, expect, type Page } from '@playwright/test';
import { TOOLS } from '../../src/config/tools';
import { fillExample, results } from './helpers';

/** Ease-of-use behaviour shared by all calculators. */
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;
const top = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().top);

/** Open a tool and wait until its form responds. */
async function open(page: Page, slug: string) {
  await page.goto(`/tools/${slug}/`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('everyday entries are understood and unclear ones are still rejected', async ({ page }) => {
  await open(page, 'paint');
  const length = page.locator('#mt-11-rooms-0-length');
  await length.pressSequentially(`12'6"`);
  await expect(length).toHaveValue(`12'6"`);
  await expect(page.getByText('= 12.5 ft')).toBeVisible();
  await page.locator('#mt-11-rooms-0-width').pressSequentially('8 ft');
  await page.locator('#mt-11-coverage').pressSequentially('350 sq ft');
  await page.locator('#mt-11-allowance').fill('10%');
  await page.locator('#mt-11-price').pressSequentially('$45');
  await expect(results(page)).toContainText('Containers to buy');
  await expect(results(page)).toContainText('$45.00');
  await expect(results(page)).toContainText('200 ft²'); // 12.5 × 8 × 2 coats
  await length.fill('20x10');
  await page.locator('#mt-11-coverage').focus();
  await expect(page.locator('#mt-11-rooms-0-length-error')).toContainText('enter a number');
  await expect(results(page)).not.toContainText('Containers to buy');
});

test('switching units converts a feet-and-inches entry', async ({ page }) => {
  await open(page, 'flooring-box-calculator');
  await page.locator('#mt-04-rooms-0-length').fill('10 ft 6 in');
  await page.locator('summary', { hasText: 'Change units or currency' }).click();
  await page.locator('#mt-04-unit').selectOption('m');
  await expect(page.locator('#mt-04-rooms-0-length')).toHaveValue('3.2004');
});

test('phone: + in adds the foot mark so inches can follow', async ({ page }) => {
  await open(page, 'flooring-box-calculator');
  const length = page.locator('#mt-04-rooms-0-length');
  await length.fill('12');
  const add = page.getByRole('button', { name: /add inches to length/ }).first();
  if (!isPhone(page)) { await expect(add).toBeHidden(); return; }
  await add.click();
  await expect(length).toBeFocused();
  await page.keyboard.type('6');
  await expect(page.getByText('= 12.5 ft')).toBeVisible();
});

for (const slug of ['paint', 'drywall', 'insulation']) {
  test(`${slug} starts on measuring walls`, async ({ page }) => {
    await open(page, slug);
    await expect(page.getByRole('radio', { name: 'Measure walls' })).toBeChecked();
    await expect(page.getByLabel('Height')).toBeVisible();
  });
}

test('Reset and Fill example can be undone', async ({ page }) => {
  await open(page, 'paint');
  const length = page.locator('#mt-11-rooms-0-length');
  await length.fill('14');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(length).toHaveValue('');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(length).toHaveValue('14');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Fill example' }).click();
  await expect(page.getByText('The example replaced your numbers.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(length).toHaveValue('14');

  // Editing after a reset withdraws the offer, so Undo cannot overwrite new entries.
  await page.getByRole('button', { name: 'Reset' }).click();
  await length.fill('9');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('a second Reset or an example does not lose the numbers', async ({ page }) => {
  await open(page, 'paint');
  const undo = page.getByRole('button', { name: 'Undo' });
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Fill example' }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(undo).toHaveCount(0); // nothing of the visitor's own was replaced

  await page.locator('#mt-11-rooms-0-length').fill('14');
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Fill example' }).click();
  await undo.click();
  await expect(page.locator('#mt-11-rooms-0-length')).toHaveValue('14');
});

test('phone: Show results goes to the answer, or to the first missing field', async ({ page }) => {
  test.skip(!isPhone(page), 'Results sit beside the form on desktop.');
  await open(page, 'paint');
  await page.getByRole('button', { name: 'Show results' }).click();
  await expect(page.locator('#mt-11-rooms-0-length')).toBeFocused();
  await expect(page.locator('#mt-11-rooms-0-length')).toBeInViewport();
  await page.locator('#mt-11-rooms-0-length').fill('50');
  await page.locator('#mt-11-rooms-0-width').fill('8');
  await page.locator('#mt-11-coverage').fill('350');
  await page.getByRole('button', { name: 'Show results' }).click();
  await expect(page.locator('#results-heading')).toBeFocused();
  await expect.poll(() => top(page, '#results-heading')).toBeLessThan(200);
  await expect(page.locator('[data-answer-bar]')).toHaveCount(0);
});

test.describe('every calculator', () => {
  for (const t of TOOLS) {
    test(`${t.slug}: first number box on the first screen; answer always in reach`, async ({ page }) => {
      await open(page, t.slug);
      const box = await page.locator('main form input[inputmode="decimal"]').first().boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
      await fillExample(page);
      const bar = page.locator('[data-answer-bar]');
      if (!isPhone(page)) { await expect(bar).toHaveCount(0); return; }
      await expect(bar).toBeInViewport();
      await expect(bar.locator('p')).not.toBeEmpty();
      await bar.getByRole('button', { name: 'See details' }).click();
      await expect(bar).toHaveCount(0);
      await expect.poll(() => top(page, '#results-heading')).toBeLessThan(200);
    });
  }
});
