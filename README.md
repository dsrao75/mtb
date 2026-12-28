# MaterialToolbox.com

> Make every material count. Calculate. Compare. Optimize. Save.

Static-first, local-first material purchasing and verification tools, built to the
**MaterialToolbox V1.2 Development Package** (`../requirements/`). No backend except
one contact-form mail function, no
database, no authentication, no AI API, no live supplier catalog. All calculations
run in the browser.

## Tools

| ID | Tool | Route | Release |
|----|------|-------|---------|
| MT-01 | Purchase Check | `/tools/purchase-check/` | P0 |
| MT-02 | Package Comparison | `/tools/package-comparison/` | P0 |
| MT-03 | True Material Cost | `/tools/true-material-cost/` | P0 |
| MT-04 | Flooring Box Calculator | `/tools/flooring-box-calculator/` | P0 |
| MT-05 | Overbuy / Shortage | `/tools/overbuy-shortage/` | P0 |
| MT-06 | Supplier Quote Comparison | `/tools/supplier-quote-comparison/` | P1 |
| MT-07 | Budget Simulator | `/tools/material-budget/` | P1 |
| MT-08 | Wallpaper Roll Calculator | `/tools/wallpaper-roll-calculator/` | P1 |
| MT-09 | Tile Quantity Calculator | `/tools/tile-quantity/` | P1 |
| MT-10 | Return / Surplus | `/tools/material-return-surplus/` | P1 |

All ten are implemented. Whether P1 tools ship with the private beta or later is an
owner decision (V1.2 §21) — remove their pages/registry entries to ship P0 only.

## Stack

Astro 7 static pages · React 19 islands · TypeScript strict · Tailwind CSS 4 · Zod 4 ·
decimal.js (MIT — record in license review) · Vitest. Node 24.13.0 LTS and npm 11.6.2, pinned in `.nvmrc` and `packageManager` (CI and Cloudflare Pages read `.nvmrc`). The minimum is Node 22.23.4 / npm 10.8.2, set by the locked Astro and sitemap packages; package versions are pinned in `package-lock.json`.

## Commands

```bash
npm ci            # install from lockfile
npm run dev       # http://localhost:4321
npm test          # unit + integration tests (all acceptance examples)
npm run check     # astro check (strict TypeScript)
npm run build     # static site → dist/
npm run preview   # serve dist/ locally
```

## Repository layout

```
src/
  pages/            tools/, categories/, guides/, legal/, index, about, projects, 404
  layouts/          BaseLayout, ToolLayout, PageLayout
  components/
    forms/          Field components, area (rooms/exclusions) and cost inputs
    results/        Status banner, metrics, cost table, quantity diagram, comparison table, report model
    tools/          One React island per tool + ToolShell, useToolForm, SavePanel
    site/           Header, footer, cards, directory search, projects manager
  engines/          Pure calculation engines: quantity/, pricing/, verification/, wallpaper/, returns/, common.ts, registry.ts
  schemas/          Zod field schemas (text → Decimal) and shared form schemas
  storage/          Project types/validation, IndexedDB store, localStorage prefs
  config/           Site config and tool registry metadata
  content/          Guides
  utils/            decimal, parse (fractions), units, money, csv, path, analytics stub
tests/unit, tests/integration, tests/e2e (placeholder)
docs/requirements, docs/architecture, docs/ip
public/_headers     Cloudflare Pages security headers
```

## Architecture in one line

CDN → static HTML → React island → Zod schema validation → pure engine →
result model → display / print / CSV / local storage. Calculator inputs are never sent to a server.

See `docs/architecture/overview.md` and `docs/architecture/formulas.md`.

## Deployment (Cloudflare Pages)

1. Private GitHub repo; branch protection on `main` with required CI and PR review.
2. Cloudflare Pages project: build `npm run build`, output `dist`, Node from `.nvmrc`.
   Preview deployments per PR; production deploys require manual approval.
3. DNS: **do not change registrar/DNS until the owner approves.** Preserve existing
   records; redirect `www`, `.net` and `.in` to `https://materialtoolbox.com` preserving paths.
4. Verify TLS, redirects and Search Console ownership. Rollback = redeploy the previous successful deployment.

## Owner decisions still open (V1.2 §21)

- Approve scope, visual identity, legal policies (privacy/terms are marked **Draft**), report format.
- Confirm the contact address (placeholder `hello@materialtoolbox.com` in `src/config/site.ts`).
- Contact form: `POST /api/contact` (`worker/index.ts`) is the only server code. It emails the message and stores nothing.
  In Cloudflare, verify your inbox as an Email Routing destination, then add it to the Worker `mtb` as a **secret** named
  `CONTACT_TO`. Until then the form tells visitors to use email instead. Never put the inbox address in this repository.
- Provide an Open Graph image (none is referenced yet).
- Trademark/patent review scope (see `docs/ip/`), independent formula validation, usability testing.
- Analytics provider (stub in `src/utils/analytics.ts` sends nothing).

## Status

This is a working implementation of the V1.2 baseline, not a production-approved release.
The release gates in V1.2 §18 (independent domain review, accessibility audit with AT users,
security review, IP review, usability with 10–15 users) have **not** been performed.
