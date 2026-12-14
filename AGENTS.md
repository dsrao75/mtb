# Agent / contributor guide

- Source of truth: `../requirements/MaterialToolbox_V1.2_Development_Package.pdf`. Traceability: `docs/requirements/traceability.md`.
- **Engines are pure.** No DOM, storage, network or analytics in `src/engines/**`. Signature: `calculate(input) → { ok: true, value } | { ok: false, errors }`.
- **Decimal only.** Use `@/utils/decimal`; never JS floats for quantities or money. No intermediate rounding; money rounds only at line boundaries (`docs/architecture/formulas.md`).
- **Unknown ≠ zero.** Blank optional cost fields are `null` and keep totals incomplete.
- Bump the engine's `*_ENGINE_VERSION` when results can change; add a test.
- Every acceptance example in V1.2 §04–08 must stay in `tests/unit/engines.test.ts`. Run `npm test && npm run check && npm run build` before a PR.
- No third-party scripts, fonts, ads or trackers (SEC-06). No user inputs in URLs, logs or analytics (SEC-03).
- Escape user text (React does); never use `dangerouslySetInnerHTML` with user data. CSV via `@/utils/csv` only.
- Accessibility: labels on every input, errors linked via `aria-describedby`, status never color-only, 44 px targets.
- Do not copy competitor layouts, copy, algorithms or assets (V1.2 §20).
