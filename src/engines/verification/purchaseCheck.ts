import { type Dec, ZERO, max } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import {
  type CostBreakdown, type EngineOutput, type TaxableLines,
  costBreakdown, describeMissing, failure, issue, perUnit, planQuantity, success,
} from '../common';

export const PURCHASE_CHECK_ENGINE_VERSION = '1.0.0';

export interface PurchaseCheckInput {
  net: Dec;
  allowancePct: Dec;
  coverage: Dec;
  intendedCount: Dec;
  price: Dec | null;
  delivery: Dec | null;
  /** Delivery for the revised order; when null the intended delivery is assumed (and flagged). */
  revisedDelivery: Dec | null;
  fees: Dec | null;
  taxRatePct: Dec | null;
  taxable: TaxableLines;
  budget: Dec | null;
  confirmations: { compatibility: boolean; coverageFromLabel: boolean; revisedDelivery: boolean };
  currency: CurrencyCode;
}

export type StatusLevel = 'red' | 'amber' | 'green' | 'gray';

export interface OrderSide {
  count: Dec;
  purchased: Dec;
  shortage: Dec;
  surplus: Dec;
  cost: CostBreakdown;
  effectiveCost: Dec | null; // total / N
}

export interface PurchaseCheckResult {
  net: Dec;
  allowance: Dec;
  planned: Dec;
  coverage: Dec;
  requiredCount: Dec;
  additionalCount: Dec;
  intended: OrderSide;
  revised: OrderSide & { changed: boolean; deliveryAssumed: boolean };
  budget: { amount: Dec; intendedRemaining: Dec | null; revisedRemaining: Dec | null } | null;
  status: { level: StatusLevel; headline: string; reasons: string[] };
}

/**
 * MT-01. Status: red = shortage or known budget breach; amber = unknown costs or
 * unchecked assumptions; green = quantity satisfied only; gray = not evaluated (UI).
 * Never implies installation readiness.
 */
export function calculatePurchaseCheck(input: PurchaseCheckInput): EngineOutput<PurchaseCheckResult> {
  if (input.coverage.lte(0)) return failure([issue('coverage', 'zero_coverage', 'Coverage per package must be greater than zero.')]);
  if (!input.intendedCount.isInteger()) return failure([issue('intendedCount', 'not_integer', 'Intended packages must be a whole number.')]);

  const plan = planQuantity(input.net, input.allowancePct, input.coverage);
  const R = plan.planned;
  const intendedP = input.intendedCount.times(input.coverage);
  const additional = max(ZERO, plan.packages.minus(input.intendedCount));
  const revisedCount = input.intendedCount.plus(additional);
  const changed = additional.gt(ZERO);

  const cost = (count: Dec, delivery: Dec | null) =>
    costBreakdown({
      quantity: count, unitPrice: input.price, discount: ZERO, delivery, fees: input.fees,
      taxRatePct: input.taxRatePct, taxable: input.taxable, currency: input.currency,
    });

  const intendedCost = cost(input.intendedCount, input.delivery);
  if (!intendedCost.ok) return failure(intendedCost.errors);
  const deliveryAssumed = changed && input.revisedDelivery === null;
  const revisedCost = changed ? cost(revisedCount, input.revisedDelivery ?? input.delivery) : intendedCost;
  if (!revisedCost.ok) return failure(revisedCost.errors);

  const revisedP = revisedCount.times(input.coverage);
  const intended: OrderSide = {
    count: input.intendedCount,
    purchased: intendedP,
    shortage: max(ZERO, R.minus(intendedP)),
    surplus: max(ZERO, intendedP.minus(R)),
    cost: intendedCost.value,
    effectiveCost: perUnit(intendedCost.value.total, input.net),
  };
  const revised = {
    count: revisedCount,
    purchased: revisedP,
    shortage: max(ZERO, R.minus(revisedP)),
    surplus: max(ZERO, revisedP.minus(R)),
    cost: revisedCost.value,
    effectiveCost: perUnit(revisedCost.value.total, input.net),
    changed,
    deliveryAssumed,
  };

  const budget = input.budget === null ? null : {
    amount: input.budget,
    intendedRemaining: intended.cost.total === null ? null : input.budget.minus(intended.cost.total),
    revisedRemaining: revised.cost.total === null ? null : input.budget.minus(revised.cost.total),
  };

  // ---- Status
  const red: string[] = [];
  const amber: string[] = [];
  if (intended.shortage.gt(ZERO)) red.push(`Shortage: the intended order is short of the planned requirement. Add ${additional.toFixed()} package(s).`);
  if (budget?.intendedRemaining?.lt(ZERO)) red.push('Known costs of the intended order exceed the budget.');
  if (budget && changed && budget.revisedRemaining?.lt(ZERO)) red.push('The revised order exceeds the budget.');
  if (!intended.cost.complete) amber.push(`Unknown costs: ${describeMissing(intended.cost.missing)}. Total is incomplete.`);
  if (budget && intended.cost.total === null) amber.push('Budget cannot be checked until all costs are known.');
  if (!input.confirmations.compatibility) amber.push('Product compatibility (same product, color/batch, specification) not confirmed.');
  if (!input.confirmations.coverageFromLabel) amber.push('Coverage per package not confirmed from the manufacturer label.');
  if (changed && !input.confirmations.revisedDelivery) amber.push('Delivery for the revised quantity not confirmed.');

  let level: StatusLevel;
  let headline: string;
  if (red.length) {
    level = 'red';
    headline = intended.shortage.gt(ZERO) ? 'Shortage found' : 'Over budget';
  } else if (amber.length) {
    level = 'amber';
    headline = 'Quantity covered — items to verify';
  } else {
    level = 'green';
    headline = 'Quantity covers the planned requirement';
  }

  return success({
    net: plan.net, allowance: plan.allowance, planned: R, coverage: input.coverage,
    requiredCount: plan.packages, additionalCount: additional,
    intended, revised, budget,
    status: { level, headline, reasons: [...red, ...amber] },
  });
}
