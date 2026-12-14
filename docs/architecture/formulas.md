# Formulas and rounding

Symbols: N net requirement · a allowance fraction (input as %) · R = N × (1 + a) · C coverage per package ·
Q = ceil(R ÷ C) (or max(minimum, ·) where a minimum applies, only for R > 0) · P = Q × C · surplus = P − R.

## Arithmetic
- decimal.js, 40 significant digits, ROUND_HALF_UP. No binary floating point and no intermediate rounding.
- `ceil` is applied to the exact quotient: an exact multiple (220 ÷ 20 = 11) is not rounded up.
- Unit conversions are exact: 1 in = 0.0254 m, 1 ft = 0.3048 m, 1 yd = 0.9144 m; areas are squares of these.
- Accepted input: decimals, `3/4`, `12 1/2`, `12-1/2`, and `1,250.5` (groups of three). Rejected: `1e3`, `12,5`, `Infinity`, `NaN`, `1/0`, negatives, values above sanity limits.

## Money rounding boundaries (currency minor unit, half-up)
1. Material subtotal = round(quantity × unit price).
2. Discount, delivery, fees, restocking fee, shipping: each rounded as a line.
3. Taxable base = sum of selected (already rounded) lines.
4. Tax = round(taxable base × rate).
5. Total = sum of rounded lines. A tax rate of 0 is known even if the taxable base is not.
6. Per-unit costs (total ÷ N, total ÷ P) are kept exact and rounded only for display.

Unknown (blank) delivery, fees or tax make the total `null` (incomplete); the known subtotal is shown separately.

## Per tool
| Tool | Core formula |
|------|--------------|
| MT-01 | Shortage = max(0, R − intended × C); additional = max(0, Q − intended); revised count = intended + additional |
| MT-02 | Q = max(min, ceil(R ÷ C)) per option; rankings: lowest complete total, least surplus, fewest packages (ties listed) |
| MT-03 | Total = (qty × price − discount) + delivery + fees + tax; effective = total ÷ N; purchased unit = total ÷ P |
| MT-04 | N = Σ(room L × W − exclusions); then R, Q, P |
| MT-05 | Net shortage max(0, N − P); planned shortage max(0, R − P); excess beyond net/plan; extra = ceil(planned shortage ÷ C) |
| MT-06 | C normalized to requirement unit; units = ceil(max(min, ceil(R ÷ C)) ÷ pack) × pack; definitive winner only if all comparable quotes complete |
| MT-07 | Remaining = budget − total; delta vs first complete scenario |
| MT-08 | strips = ceil(width ÷ W); cut = H + T or ceil((H + T) ÷ r) × r; per group rolls = ceil(strips ÷ floor(L ÷ cut)); infeasible if floor(L ÷ cut) = 0 |
| MT-09 | C = manufacturer coverage, or ≈ L × W × tiles per box (approximate) |
| MT-10 | gross = count × price; fee = round(gross × %); net = gross − fee − shipping |
