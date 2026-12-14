import type { Dec } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import { type CostBreakdown, type EngineOutput, type TaxableLines, costBreakdown, failure, perUnit, success } from '../common';

export const TRUE_COST_ENGINE_VERSION = '1.0.0';

export interface TrueCostInput {
  net: Dec; // N, in the chosen area/length unit
  purchased: Dec | null; // P, same unit
  quantity: Dec; // packages or purchased units
  price: Dec | null; // per package / unit
  discount: Dec;
  delivery: Dec | null;
  fees: Dec | null;
  taxRatePct: Dec | null;
  taxable: TaxableLines;
  currency: CurrencyCode;
}

export interface TrueCostResult {
  cost: CostBreakdown;
  effectiveProjectCost: Dec | null; // total / N
  purchasedUnitCost: Dec | null; // total / P
  knownLines: number; // completeness, out of 4 (material, delivery, fees, tax)
}

/** MT-03. Tax rules are never assumed: unknown tax yields a pre-tax subtotal only. */
export function calculateTrueCost(input: TrueCostInput): EngineOutput<TrueCostResult> {
  const out = costBreakdown({
    quantity: input.quantity, unitPrice: input.price, discount: input.discount, delivery: input.delivery,
    fees: input.fees, taxRatePct: input.taxRatePct, taxable: input.taxable, currency: input.currency,
  });
  if (!out.ok) return failure(out.errors);
  const cost = out.value;
  return success({
    cost,
    effectiveProjectCost: perUnit(cost.total, input.net),
    purchasedUnitCost: input.purchased === null ? null : perUnit(cost.total, input.purchased),
    knownLines: 4 - cost.missing.length,
  });
}
