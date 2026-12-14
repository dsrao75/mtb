import { type Dec, ZERO, ceilDiv, max, pct, sum, ONE } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';

/* ------------------------------------------------------------------ *
 * Engine contract (V1.2 §09):
 *   calculate(input: ValidatedInput): Result | ValidationError
 * Engines are pure and deterministic: no DOM, storage, network or analytics.
 * ------------------------------------------------------------------ */

export interface Issue {
  /** Dot path of the offending field, e.g. "rooms.0.exclusions.1.width". */
  path: string;
  code: string;
  message: string;
}

export type EngineOutput<T> = { ok: true; value: T } | { ok: false; errors: Issue[] };

export const success = <T>(value: T): EngineOutput<T> => ({ ok: true, value });
export const failure = <T>(errors: Issue[]): EngineOutput<T> => ({ ok: false, errors });
export const issue = (path: string, code: string, message: string): Issue => ({ path, code, message });

/** Upper bounds that guard against overflow and obviously mistyped values. */
export const LIMITS = {
  quantity: 1_000_000_000,
  money: 10_000_000_000,
  count: 1_000_000,
  percent: 100,
} as const;

/* ---------------------------- Quantity ---------------------------- */

/**
 * Common rules (V1.2 §03):
 *   N = net requirement; a = allowance fraction; R = N × (1 + a)
 *   C = coverage per package; Q = ceil(R / C); P = Q × C; surplus = P − R
 * Zero net may return zero packages. Exact multiples are not rounded up.
 */
export interface QuantityPlan {
  net: Dec;
  allowanceFraction: Dec;
  allowance: Dec; // R − N
  planned: Dec; // R
  coverage: Dec; // C
  packages: Dec; // Q
  purchased: Dec; // P
  surplus: Dec; // P − R
}

export function plannedRequirement(net: Dec, allowancePct: Dec): Dec {
  return net.times(ONE.plus(pct(allowancePct)));
}

export function planQuantity(net: Dec, allowancePct: Dec, coverage: Dec, minimumCount: Dec = ZERO): QuantityPlan {
  const a = pct(allowancePct);
  const planned = net.times(ONE.plus(a));
  const packages = planned.gt(ZERO) ? max(minimumCount, ceilDiv(planned, coverage)) : ZERO;
  const purchased = packages.times(coverage);
  return {
    net,
    allowanceFraction: a,
    allowance: planned.minus(net),
    planned,
    coverage,
    packages,
    purchased,
    surplus: purchased.minus(planned),
  };
}

/* ------------------------------ Cost ------------------------------ */

export interface TaxableLines {
  material: boolean;
  delivery: boolean;
  fees: boolean;
}

export const MATERIAL_ONLY: TaxableLines = { material: true, delivery: false, fees: false };

export interface CostInput {
  quantity: Dec; // packages or purchased units
  unitPrice: Dec | null;
  discount: Dec; // amount off the material subtotal; 0 when none
  delivery: Dec | null;
  fees: Dec | null;
  taxRatePct: Dec | null;
  taxable: TaxableLines;
  currency: CurrencyCode;
}

export type CostKey = 'material' | 'discount' | 'delivery' | 'fees' | 'tax';

export interface CostBreakdown {
  materialSubtotal: Dec | null;
  discount: Dec;
  discountedSubtotal: Dec | null;
  delivery: Dec | null;
  fees: Dec | null;
  taxableBase: Dec | null;
  tax: Dec | null;
  /** Grand total: null whenever any line is unknown (FR-05). */
  total: Dec | null;
  /** Sum of the lines that are known; only meaningful alongside `missing`. */
  knownTotal: Dec;
  /** Total before tax when every non-tax line is known. */
  preTaxSubtotal: Dec | null;
  missing: CostKey[];
  complete: boolean;
}

export const COST_LABEL: Record<CostKey, string> = {
  material: 'package price',
  discount: 'discount',
  delivery: 'delivery',
  fees: 'other fees',
  tax: 'tax rate',
};

/**
 * Rounding boundaries (documented in docs/architecture/formulas.md):
 *   material subtotal = round(quantity × unit price)
 *   discount, delivery, fees are entered money and rounded to minor units
 *   taxable base = sum of selected rounded lines
 *   tax = round(taxable base × rate)
 *   total = discounted subtotal + delivery + fees + tax (sum of rounded lines)
 */
export function costBreakdown(input: CostInput): EngineOutput<CostBreakdown> {
  const { currency } = input;
  const r = (v: Dec | null) => (v === null ? null : roundMoney(v, currency));

  const materialSubtotal = r(input.unitPrice === null ? null : input.quantity.times(input.unitPrice));
  const discount = roundMoney(input.discount, currency);
  if (materialSubtotal !== null && discount.gt(materialSubtotal)) {
    return failure([issue('discount', 'discount_exceeds_subtotal', 'Discount cannot be larger than the material subtotal.')]);
  }
  const discountedSubtotal = materialSubtotal === null ? null : materialSubtotal.minus(discount);
  const delivery = r(input.delivery);
  const fees = r(input.fees);

  let taxableBase: Dec | null = ZERO;
  const parts: [boolean, Dec | null][] = [
    [input.taxable.material, discountedSubtotal],
    [input.taxable.delivery, delivery],
    [input.taxable.fees, fees],
  ];
  for (const [selected, value] of parts) {
    if (!selected) continue;
    taxableBase = value === null || taxableBase === null ? null : taxableBase.plus(value);
  }

  let tax: Dec | null;
  if (input.taxRatePct === null) tax = null;
  else if (input.taxRatePct.isZero()) tax = ZERO;
  else tax = taxableBase === null ? null : roundMoney(taxableBase.times(pct(input.taxRatePct)), currency);

  const missing: CostKey[] = [];
  if (discountedSubtotal === null) missing.push('material');
  if (delivery === null) missing.push('delivery');
  if (fees === null) missing.push('fees');
  if (tax === null) missing.push('tax');

  const known = [discountedSubtotal, delivery, fees, tax].filter((v): v is Dec => v !== null);
  const preTaxKnown = discountedSubtotal !== null && delivery !== null && fees !== null;
  const complete = missing.length === 0;

  return success({
    materialSubtotal,
    discount,
    discountedSubtotal,
    delivery,
    fees,
    taxableBase,
    tax,
    total: complete ? sum(known) : null,
    knownTotal: sum(known),
    preTaxSubtotal: preTaxKnown ? discountedSubtotal!.plus(delivery!).plus(fees!) : null,
    missing,
    complete,
  });
}

export function describeMissing(missing: CostKey[]): string {
  return missing.map((k) => COST_LABEL[k]).join(', ');
}

/** Effective cost per unit of requirement; undefined (null) at zero net or unknown total. */
export function perUnit(total: Dec | null, quantity: Dec): Dec | null {
  if (total === null || quantity.lte(ZERO)) return null;
  return total.div(quantity);
}

/* ---------------------------- Ranking ----------------------------- */

export interface Ranked {
  id: string;
  label: string;
  value: Dec;
}

export interface Ranking {
  /** Ids sharing the best value (more than one means a tie, FR-06). */
  winners: string[];
  ordered: Ranked[];
  tie: boolean;
}

/** Rank ascending. Returns null when nothing is rankable. */
export function rankAscending(items: Ranked[]): Ranking | null {
  if (items.length === 0) return null;
  const ordered = [...items].sort((a, b) => a.value.comparedTo(b.value));
  const best = ordered[0]!.value;
  const winners = ordered.filter((i) => i.value.eq(best)).map((i) => i.id);
  return { winners, ordered, tie: winners.length > 1 };
}
