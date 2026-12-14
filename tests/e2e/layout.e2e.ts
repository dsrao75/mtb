import { test, expect } from '@playwright/test';
import { TOOLS } from '../../src/config/tools';
import { fillExample } from './helpers';

/** Responsive down to 320 px with no horizontal page scrolling (Lean V1.3 §09–14). */
test.describe('narrow screens', () => {
  test.use({ viewport: { width: 320, height: 720 } });
  for (const path of ['/', '/tools/', ...TOOLS.map((t) => `/tools/${t.slug}/`)]) {
    test(`no horizontal scroll at 320 px: ${path}`, async ({ page }) => {
      await page.goto(path);
      if (path.startsWith('/tools/') && path !== '/tools/') await fillExample(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test('touch targets on the homepage are at least 44 px tall', async ({ page }) => {
  await page.goto('/');
  const small = await page.$$eval('main a, main button, main input', (els) =>
    els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44 && getComputedStyle(e).display !== 'inline'; })
      .map((e) => `${e.tagName} ${(e.textContent || (e as HTMLInputElement).placeholder || '').trim().slice(0, 30)} ${Math.round(e.getBoundingClientRect().height)}px`));
  expect(small).toEqual([]);
});
