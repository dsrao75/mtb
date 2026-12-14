import { test, expect } from '@playwright/test';
import { fillExample, results } from './helpers';

/** Lean V1.3 worked examples, checked in the browser (pages 05–07, MT07 on page 04). */
const CASES: { slug: string; expect: string[] }[] = [
  { slug: 'paint', expect: ['Containers to buy', '3', '2.5143 gal', '$135.00'] },
  { slug: 'concrete', expect: ['Bags to buy', '62', '36.6667 ft³', '33.3333 ft³', '$403.00'] },
  { slug: 'drywall', expect: ['Sheets to buy', '11', '352 ft²', '$165.00'] },
  { slug: 'mulch', expect: ['Bags to buy', '15', '30 ft³', '1.1111 yd³', '$67.50'] },
  { slug: 'gravel', expect: ['1.25 ton', '2,500 lb', '25 ft³', '$56.25'] },
  { slug: 'baseboard-trim', expect: ['Pieces to buy', '7', '51.7 ft', '47 ft', '$84.00'] },
  { slug: 'insulation', expect: ['Packages to buy', '6', '220 ft²', '$270.00'] },
  { slug: 'deck-boards', expect: ['Boards to buy', '24', '21', '252 ft', '$600.00'] },
  { slug: 'grout', expect: ['Bags to buy', '4', '198 ft²', '$88.00'] },
  { slug: 'tile-adhesive', expect: ['Bags to buy', '4', '198 ft²', '$112.00'] },
  { slug: 'tile-quantity', expect: ['25', '198 ft²', '$1,200.00'] },
];

for (const c of CASES) {
  test(`worked example: ${c.slug}`, async ({ page }) => {
    await page.goto(`/tools/${c.slug}/`);
    await fillExample(page);
    for (const text of c.expect) await expect(results(page)).toContainText(text);
  });
}

test('MT-07: 10% contingency on $575 → $632.50, over by $32.50', async ({ page }) => {
  await page.goto('/tools/material-budget/');
  await fillExample(page);
  await expect(results(page)).toContainText('$25.00 left');
  await page.locator('#mt-07-contingency').fill('10');
  await expect(results(page)).toContainText('$632.50');
  await expect(results(page)).toContainText('Over by $32.50');
});

test('MT-01: shortage of 3.5 ft², 14 boxes, revised $803', async ({ page }) => {
  await page.goto('/tools/purchase-check/');
  await fillExample(page);
  for (const t of ['3.5 ft²', '14', '$803.00']) await expect(results(page)).toContainText(t);
});
