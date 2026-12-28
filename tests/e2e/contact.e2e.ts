import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** The email service is replaced by a stand-in: these tests never send mail. */
async function open(page: Page, status = 200) {
  const sent: Record<string, string>[] = [];
  await page.route('**/api/contact', async (route) => { sent.push(route.request().postDataJSON()); await route.fulfill({ status, json: status === 200 ? { ok: true } : { error: 'x' } }); });
  await page.goto('/legal/contact/');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  return sent;
}
async function fill(page: Page) {
  await page.getByLabel('Topic').selectOption('Suggest a calculator');
  await page.getByLabel('Message').fill('Please add a fence calculator.');
}

test('contact form: sends a message and confirms it', async ({ page }) => {
  const sent = await open(page);
  await fill(page);
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Your message was sent.')).toBeVisible();
  expect(sent).toEqual([{ topic: 'Suggest a calculator', name: '', email: 'sam@example.com', message: 'Please add a fence calculator.', website: '' }]);
  expect(page.url()).toMatch(/\/legal\/contact\/$/);
});

test('contact form: explains mistakes next to the field and sends nothing', async ({ page }) => {
  const sent = await open(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByLabel('Topic')).toBeFocused();
  await expect(page.getByText('Choose a topic.')).toBeVisible();
  await expect(page.getByText('at least 10 characters')).toBeVisible();
  await fill(page);
  await page.getByLabel('Email').fill('sam@');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByLabel('Email')).toBeFocused();
  expect(sent).toEqual([]);
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test('contact form: a failure keeps the text and offers email', async ({ page }) => {
  await open(page, 502);
  await fill(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert').getByRole('link', { name: 'hello@materialtoolbox.com' })).toBeVisible();
  await expect(page.getByLabel('Message')).toHaveValue('Please add a fence calculator.');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
});

test('contact form: fits a 320 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
