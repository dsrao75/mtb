import { type Dec, ZERO } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import {
  type CostBreakdown, type EngineOutput, type Issue, type Ranking, type TaxableLines,
  costBreakdown, failure, issue, perUnit, planQuantity, plannedRequirement, rankAscending, success,
} from '../common';

export const PACKAGE_COMPARISON_ENGINE_VERSION = '1.0.0';

export interface PackageOption {
  id: string;
  label: string;
  coverage: Dec;
  price: Dec | null;
  minimumCount: Dec;
  delivery: Dec | null;
  fees: Dec | null;
  taxRatePct: Dec | null;
  comparable: boolean; // user confirmed specs match the requirement
}

export interface PackageComparisonInput {
  net: Dec;
  allowancePct: Dec;
  taxable: TaxableLines;
  currency: CurrencyCode;
  options: PackageOption[];
}

export type OptionState = 'complete' | 'incomplete' | 'unconfirmed';

export interface OptionResult {
  id: string;
  label: string;
  packages: Dec;
  purchased: Dec;
  surplus: Dec;
  cost: CostBreakdown;
  effectiveCost: Dec | null;
  state: OptionState;
}

export interface PackageComparisonResult {
  net: Dec;
  planned: Dec;
  options: OptionResult[];
  lowestTotal: Ranking | null;
  leastSurplus: Ranking | null;
  fewestPackages: Ranking | null;
  excluded: { id: string; label: string; reason: string }[];
}

/**
 * MT-02. Each alternative is evaluated independently (no mixed-package optimization):
 *   Q = max(minimum, ceil(R / C)) for positive R.
 * Only confirmed-comparable options are ranked; totals are ranked only when complete.
 */
export function calculatePackageComparison(input: PackageComparisonInput): EngineOutput<PackageComparisonResult> {
  if (input.options.length < 2 || input.options.length > 10) {
    return failure([issue('options', 'option_count', 'Compare between 2 and 10 alternatives.')]);
  }
  const errors: Issue[] = [];
  const R = plannedRequirement(input.net, input.allowancePct);
  const options: OptionResult[] = [];
  input.options.forEach((o, i) => {
    if (o.coverage.lte(0)) { errors.push(issue(`options.${i}.coverage`, 'zero_coverage', 'Coverage must be greater than zero.')); return; }
    if (!o.minimumCount.isInteger()) { errors.push(issue(`options.${i}.minimumCount`, 'not_integer', 'Minimum count must be a whole number.')); return; }
    const plan = planQuantity(input.net, input.allowancePct, o.coverage, o.minimumCount);
    const cost = costBreakdown({
      quantity: plan.packages, unitPrice: o.price, discount: ZERO, delivery: o.delivery, fees: o.fees,
      taxRatePct: o.taxRatePct, taxable: input.taxable, currency: input.currency,
    });
    if (!cost.ok) { errors.push(...cost.errors.map((e) => ({ ...e, path: `options.${i}.${e.path}` }))); return; }
    options.push({
      id: o.id, label: o.label || `Option ${String.fromCharCode(65 + i)}`,
      packages: plan.packages, purchased: plan.purchased, surplus: plan.surplus,
      cost: cost.value, effectiveCost: perUnit(cost.value.total, input.net),
      state: !o.comparable ? 'unconfirmed' : cost.value.complete ? 'complete' : 'incomplete',
    });
  });
  if (errors.length) return failure(errors);

  const comparable = options.filter((o) => o.state !== 'unconfirmed');
  const complete = comparable.filter((o) => o.state === 'complete');
  const excluded = options
    .filter((o) => o.state !== 'complete')
    .map((o) => ({
      id: o.id, label: o.label,
      reason: o.state === 'unconfirmed' ? 'specification not confirmed as comparable' : 'total incomplete (unknown costs)',
    }));

  return success({
    net: input.net,
    planned: R,
    options,
    lowestTotal: rankAscending(complete.map((o) => ({ id: o.id, label: o.label, value: o.cost.total! }))),
    leastSurplus: rankAscending(comparable.map((o) => ({ id: o.id, label: o.label, value: o.surplus }))),
    fewestPackages: rankAscending(comparable.map((o) => ({ id: o.id, label: o.label, value: o.packages }))),
    excluded,
  });
}
