import { type Dec, sum } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import { type EngineOutput, type QuantityPlan, failure, issue, success } from '../common';
import { packageCost, planPackages } from './plan';

export const LINEAR_ENGINE_VERSION = '1.0.0';

export interface LinearInput {
  runs: Dec[];
  /** Door widths and other excluded runs. */
  exclusions: Dec[];
  allowancePct: Dec;
  stockLength: Dec;
  price: Dec | null; // per piece
  currency: CurrencyCode;
}

export interface LinearResult {
  gross: Dec;
  excluded: Dec;
  plan: QuantityPlan;
  /** Runs longer than one stock piece: they need a joint. */
  longRuns: number[];
  cost: Dec | null;
}

/** MT-16. Length-only lower bound: pieces = ceil((runs − exclusions) × (1 + a) ÷ stock length). */
export function calculateLinear(input: LinearInput): EngineOutput<LinearResult> {
  if (input.stockLength.lte(0)) return failure([issue('stockLength', 'zero_package', 'Stock length must be greater than zero.')]);
  if (input.runs.length === 0) return failure([issue('runs', 'required', 'Add at least one wall run.')]);
  const gross = sum(input.runs);
  const excluded = sum(input.exclusions);
  if (excluded.gt(gross)) return failure([issue('doors', 'exclusion_too_large', 'Door widths and other exclusions add up to more than the wall runs.')]);
  const plan = planPackages(gross.minus(excluded), input.allowancePct, input.stockLength);
  const longRuns = input.runs.flatMap((r, i) => (r.gt(input.stockLength) ? [i] : []));
  return success({ gross, excluded, plan, longRuns, cost: packageCost(plan.packages, input.price, input.currency) });
}
