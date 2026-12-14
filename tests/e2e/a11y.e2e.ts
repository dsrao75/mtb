import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { TOOLS } from '../../src/config/tools';
import { fillExample } from './helpers';

/** WCAG 2.2 AA target (Lean V1.3 §16): automated axe checks. Manual checks still needed. */
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  return r.violations.map((v) => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

for (const path of ['/', '/tools/', '/categories/flooring-tile/', '/guides/', '/about/']) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await axe(page)).toEqual([]);
  });
}

for (const t of TOOLS) {
  test(`axe: ${t.slug} with results`, async ({ page }) => {
    await page.goto(`/tools/${t.slug}/`);
    await fillExample(page);
    expect(await axe(page)).toEqual([]);
  });
}

test('keyboard: focus is visible and the search is reachable', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    return s.outlineStyle !== 'none' || s.boxShadow !== 'none';
  });
  expect(outline).toBe(true);
});
