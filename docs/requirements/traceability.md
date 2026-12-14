# Requirements traceability (V1.2)

| Req | Implementation | Verified by |
|-----|----------------|-------------|
| FR-01 decimal/fraction input, explicit units, reject invalid | `utils/parse.ts`, `schemas/fields.ts`, unit suffix on every field | `tests/unit/utils.test.ts`, `tests/integration` |
| FR-02 convert on unit switch, 1 ft = 0.3048 m | `utils/units.ts`, `useToolForm.changeUnit`, wallpaper/tile/quote unit selects | unit + integration tests; browser check |
| FR-03 multiple rooms, valid exclusions, reject negative net | `engines/quantity/area.ts`, `forms/AreaInputs.tsx` | MT-04 tests |
| FR-04 net/allowance/planned/packages/coverage/surplus separately | Metric tiles + `QuantityBar` + tables | browser |
| FR-05 cost lines, unknowns stay unknown | `engines/common.ts costBreakdown`, `CostTable` | common tests |
| FR-06 compare without re-entry, rank complete only, explain ties | MT-02/06/07, `rankAscending`, `RankTile` | MT-02/06 tests |
| FR-07 reset, copy, print, CSV, export/import, no login | `ToolShell`, `report.ts`, `storage/types.ts` | integration tests; browser |
| FR-08 formula, assumptions, example, limitations; no certification | `ToolLayout.astro`, each tool page | build |
| FR-09 opt-in local save, delete all, data-loss warning | `SavePanel`, `ProjectsManager`, `storage/prefs.ts` | browser |
| FR-10 keyboard errors, status text, mobile, not color-only | `ErrorSummary`, `StatusBanner`, `Fields.tsx`, grid-cols-1 | browser at 375 px |
| MT-01…MT-10 acceptance examples | `src/engines/**` | `tests/unit/engines.test.ts` (all pass) |
| §09 Astro + React islands, strict TS, Tailwind, Zod, decimal | `package.json`, `tsconfig.json` | `npm run check` |
| §10 data model, schemaVersion, 2 MB import, recompute | `storage/types.ts`, `sanitizeInputs` | integration tests |
| SEC-01 CSP, frame-ancestors, nosniff, referrer | `astro.config.mjs security.csp`, `public/_headers` | build output |
| SEC-02 escaping, CSV injection | React escaping, `utils/csv.ts` | unit tests |
| SEC-03/06 no inputs in analytics/URLs; no third-party scripts | `utils/analytics.ts` (no-op), ids only in `?project=&scenario=` | code review |
| SEC-05 delete local data, export backup | `ProjectsManager` | browser |
| §11 visual system | `styles/global.css` tokens | browser |
| §17 unique routes, canonical, sitemap, robots, breadcrumbs, JSON-LD | `BaseLayout`, `ToolLayout`, `@astrojs/sitemap`, `public/robots.txt` | build |

## Not done / out of scope for this build
- §18 gates requiring people or third parties: independent formula review, AT/usability testing, security & IP review, Lighthouse field data.
- E2E browser test suite (`tests/e2e/` placeholder); manual browser verification was performed during development.
- Open Graph image; final legal text; owner-confirmed contact email.
