# Architecture overview

**Runtime:** static HTML from a CDN. Each tool page hydrates one React island (`client:load`).
No server, database or API. Web Workers are not used: all arithmetic is synchronous and sub-millisecond.

```
CDN ─▶ static HTML (Astro) ─▶ React island (src/components/tools/*)
          │                        │ form state = strings exactly as typed
          │                        ▼
          │                 Zod schemas (src/schemas) ── text → Decimal | null, field-path errors
          │                        ▼
          │                 Pure engine (src/engines) ── Result | ValidationError
          │                        ▼
          │                 Result model + Report model
          │                        ▼
          └──────── display · copy · print (UI-14) · CSV · IndexedDB (opt-in) · JSON export
```

## Key modules
- `engines/common.ts` — R/Q/P quantity plan, cost breakdown with unknowns, rankings with ties.
- `engines/registry.ts` — tool id → engine + version. `config/tools.ts` — slug, name, related tools, SEO text.
- `components/tools/useToolForm.ts` — form state, touched-field error visibility, unit conversion, loading saved scenarios, input sanitizing.
- `components/tools/ToolShell.tsx` — 45/55 layout, toolbar, error summary, empty state, export/print/save, debounced live announcements.
- `storage/` — `ProjectStore` interface (async save/get/list/delete/export/import), IndexedDB implementation, Zod-validated import (2 MB limit, version check, migration hook). localStorage holds preferences only.

## Security
- Astro `security.csp` emits a hashed CSP `<meta>` per page (no `unsafe-inline`); `public/_headers` adds `frame-ancestors 'none'`, nosniff, referrer policy, HSTS, permissions policy.
- No inline `style` attributes are rendered (CSP-safe); diagrams use SVG attributes.
- User text is rendered through React (escaped). CSV cells are quoted and formula-like text is prefixed (`utils/csv.ts`).
- Imported files are parsed as JSON data, schema-validated, then reshaped to the tool's template (`sanitizeInputs`); stored totals are never trusted — results are recomputed.

## Future (only after demand, per V1.2 §09)
Cloud adapter behind `ProjectStore`, Workers + D1 or managed Postgres, auth, server-side entitlements for paid features.
