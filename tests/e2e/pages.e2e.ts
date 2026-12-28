import { test, expect } from '@playwright/test';
import { TOOLS, CATEGORY_ORDER, CATEGORIES } from '../../src/config/tools';
import { fillExample, results, watch } from './helpers';

test.describe('every calculator page', () => {
  for (const t of TOOLS) {
    test(`${t.id} ${t.name} loads, calculates its example and stays private`, async ({ page }) => {
      const w = watch(page);
      await page.goto(`/tools/${t.slug}/`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(CATEGORIES[t.category].label);
      await expect(results(page)).toContainText('Enter your numbers');
      const before = page.url();
      await fillExample(page);
      await expect(results(page)).not.toContainText('Enter your numbers');
      // Inputs never go into the URL (privacy).
      expect(page.url()).toBe(before);
      // At least 400 words of guide text below the calculator (AdSense checklist).
      const guide = page.locator('section[aria-labelledby="formula-h"], section[aria-labelledby="example-h"], section[aria-labelledby="assume-h"], section[aria-labelledby="limits-h"], section[aria-labelledby="notes-h"]');
      expect((await guide.allInnerTexts()).join(' ').split(/\s+/).length).toBeGreaterThanOrEqual(400);
      // Related tools are linked.
      await expect(page.getByRole('heading', { name: 'Related tools' })).toBeVisible();
      expect(w.errors, 'console errors').toEqual([]);
      expect(w.external, 'requests to other sites').toEqual([]);
    });
  }
});

test('homepage, directory and every category page render', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Make every material count.');
  await expect(page.getByRole('heading', { name: 'Popular calculators' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Buy smarter' })).toBeVisible();
  await page.goto('/tools/');
  await expect(page.getByText(`${TOOLS.length} calculators`, { exact: true })).toBeVisible();
  for (const c of CATEGORY_ORDER) {
    await page.goto(`/categories/${c}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${CATEGORIES[c].label} calculators`);
    const n = TOOLS.filter((t) => t.category === c).length;
    await expect(page.locator('main a[href^="/tools/"].card')).toHaveCount(n);
  }
  expect(w.errors).toEqual([]);
  expect(w.external).toEqual([]);
});
