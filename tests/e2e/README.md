# Browser E2E and accessibility tests

Playwright tests run against the built site (`dist/`), served by `serve.mjs` on port 4330.
They run twice: `desktop` (1440 × 900) and `mobile` (390 × 844, touch).

```
npm run test:e2e                       # build, serve and run everything
npx playwright test --project=desktop  # one project
npx playwright test tests/e2e/a11y.e2e.ts
```

Locally the installed Google Chrome is used, so no browser download is needed. CI installs Chromium.

| File | Covers (Lean V1.3) |
|---|---|
| `pages.e2e.ts` | All 20 calculators load, calculate their example, keep inputs out of the URL, make no requests to other sites and log no console errors. Homepage, directory and the six category pages. |
| `fixtures.e2e.ts` | The guide's worked examples for MT-11 to MT-20, MT-01, MT-09 and MT-07 contingency, checked in the page. |
| `flows.e2e.ts` | Search by synonym and keyboard; category filter; invalid input, then recovery and reset; unknown price; CSV formula escaping; print view; imperial/metric and gallon/litre switches; add and remove list rows. |
| `a11y.e2e.ts` | axe checks for WCAG 2.0–2.2 A/AA on key pages and every calculator with results; visible keyboard focus. |
| `layout.e2e.ts` | No horizontal scrolling at 320 px on every calculator; 44 px touch targets on the homepage. |

Automated checks do not replace manual screen-reader, 200% zoom and user testing.
