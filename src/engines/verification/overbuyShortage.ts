import { type Dec, ZERO, ceilDiv, floorDiv, max } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import { type EngineOutput, failure, issue, plannedRequirement, success } from '../common';

export const OVERBUY_ENGINE_VERSION = '1.0.0';

export type PurchasedInput =
  | { mode: 'coverage'; purchased: Dec; coverage: Dec | null }
  | { mode: 'packages'; packageCount: Dec; coverage: Dec };

export interface OverbuyInput {
  net: Dec;
  allowancePct: Dec;
  purchase: PurchasedInput;
  price: Dec | null; // per package
  currency: CurrencyCode;
}

export interface OverbuyResult {
  net: Dec;
  planned: Dec;
  plannedAllowance: Dec; // R − N
  purchased: Dec; // P
  coverage: Dec | null;
  netShortage: Dec; // max(0, N − P)
  plannedShortage: Dec; // max(0, R − P)
  excessBeyondNet: Dec; // max(0, P − N)
  excessBeyondPlan: Dec; // max(0, P − R)
  additionalForPlan: Dec | null;
  additionalForNet: Dec | null;
  additionalCost: Dec | null;
  /** Whole packages that sit entirely beyond the plan (candidates to keep or return). */
  wholeSurplusPackages: Dec | null;
  wholeSurplusValue: Dec | null;
}

/** MT-05. Excess beyond net is not automatically waste; installation waste is never inferred. */
export function calculateOverbuy(input: OverbuyInput): EngineOutput<OverbuyResult> {
  const { purchase } = input;
  const coverage = purchase.coverage;
  if (coverage !== null && coverage.lte(0)) return failure([issue('coverage', 'zero_coverage', 'Coverage per package must be greater than zero.')]);
  if (purchase.mode === 'packages' && !purchase.packageCount.isInteger()) {
    return failure([issue('packageCount', 'not_integer', 'Package count must be a whole number.')]);
  }
  const N = input.net;
  const R = plannedRequirement(N, input.allowancePct);
  const P = purchase.mode === 'coverage' ? purchase.purchased : purchase.packageCount.times(purchase.coverage);

  const plannedShortage = max(ZERO, R.minus(P));
  const netShortage = max(ZERO, N.minus(P));
  const excessBeyondPlan = max(ZERO, P.minus(R));
  const additionalForPlan = coverage === null ? null : ceilDiv(plannedShortage, coverage);
  const additionalForNet = coverage === null ? null : ceilDiv(netShortage, coverage);
  const wholeSurplusPackages = coverage === null ? null : floorDiv(excessBeyondPlan, coverage);
  const money = (count: Dec | null) =>
    count === null || input.price === null ? null : roundMoney(count.times(input.price), input.currency);

  return success({
    net: N,
    planned: R,
    plannedAllowance: R.minus(N),
    purchased: P,
    coverage,
    netShortage,
    plannedShortage,
    excessBeyondNet: max(ZERO, P.minus(N)),
    excessBeyondPlan,
    additionalForPlan,
    additionalForNet,
    additionalCost: money(additionalForPlan),
    wholeSurplusPackages,
    wholeSurplusValue: money(wholeSurplusPackages),
  });
}
