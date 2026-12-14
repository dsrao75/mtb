import { expect, type Page } from '@playwright/test';

export const results = (page: Page) => page.locator('section[aria-labelledby="results-heading"]');

/** Load the tool's worked example and wait for a result. */
export async function fillExample(page: Page) {
  // Retry until the React island has hydrated and the click takes effect.
  await expect(async () => {
    await page.getByRole('button', { name: 'Fill example' }).click();
    await expect(results(page).getByRole('heading', { name: 'Save & share' })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

/** Collect console errors and any request that leaves the site's own origin. */
export function watch(page: Page) {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['127.0.0.1', 'localhost'].includes(u.hostname) && !u.protocol.startsWith('data')) external.push(r.url());
  });
  return { errors, external };
}

/** Set a text field the way a user would (clear, then type). */
export async function setField(page: Page, id: string, value: string) {
  const f = page.locator(`#${id}`);
  await f.fill(value);
}
