import { type Dec, ZERO, pct } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import {
  type CostBreakdown, type EngineOutput, type Issue, type QuantityPlan, type TaxableLines,
  costBreakdown, failure, issue, planQuantity, success,
} from '../common';

export const BUDGET_ENGINE_VERSION = '1.1.0';

export interface BudgetScenario {
  id: string;
  label: string;
  net: Dec;
  allowancePct: Dec;
  coverage: Dec;
  price: Dec | null;
  delivery: Dec | null;
  fees: Dec | null;
  taxRatePct: Dec | null;
}

export interface BudgetInput {
  budget: Dec;
  taxable: TaxableLines;
  currency: CurrencyCode;
  scenarios: BudgetScenario[];
  /** Lean V1.3: contingency % of the selected known cost base (blank = 0). */
  contingencyPct?: Dec;
  /** Optional user-entered labor amount, the same for every scenario (no rate database). */
  labor?: Dec | null;
  /** Include the labor amount in the contingency base. */
  contingencyOnLabor?: boolean;
}

export interface ScenarioResult {
  id: string;
  label: string;
  plan: QuantityPlan;
  cost: CostBreakdown;
  labor: Dec;
  /** Known cost the contingency is applied to (materials, plus labor when selected). */
  contingencyBase: Dec;
  contingency: Dec;
  /** Material total + labor + contingency; null while any material cost is unknown. */
  plannedTotal: Dec | null;
  /** Same sum using only the known lines. */
  knownPlanned: Dec;
  remaining: Dec | null; // budget − planned total; negative = over budget
  status: 'within' | 'over' | 'unknown';
  /** Change in total versus the first complete scenario (baseline). */
  deltaVsBaseline: Dec | null;
}

export interface BudgetResult {
  budget: Dec;
  scenarios: ScenarioResult[];
  baselineId: string | null;
}

/**
 * MT-07. Each scenario is recomputed with MT-02/03 rules. Planned total = total + labor +
 * contingency (Lean V1.3); remaining = budget − planned total.
 * The tool never recommends reducing required quantity or allowance.
 */
export function calculateBudget(input: BudgetInput): EngineOutput<BudgetResult> {
  if (input.scenarios.length < 1 || input.scenarios.length > 5) {
    return failure([issue('scenarios', 'scenario_count', 'Use between 1 and 5 scenarios.')]);
  }
  const errors: Issue[] = [];
  const rows: Omit<ScenarioResult, 'deltaVsBaseline'>[] = [];
  input.scenarios.forEach((s, i) => {
    if (s.coverage.lte(0)) { errors.push(issue(`scenarios.${i}.coverage`, 'zero_coverage', 'Coverage must be greater than zero.')); return; }
    const plan = planQuantity(s.net, s.allowancePct, s.coverage);
    const cost = costBreakdown({
      quantity: plan.packages, unitPrice: s.price, discount: ZERO, delivery: s.delivery, fees: s.fees,
      taxRatePct: s.taxRatePct, taxable: input.taxable, currency: input.currency,
    });
    if (!cost.ok) { errors.push(...cost.errors.map((e) => ({ ...e, path: `scenarios.${i}.${e.path}` }))); return; }
    const labor = input.labor ?? ZERO;
    const contingencyBase = cost.value.knownTotal.plus(input.contingencyOnLabor ? labor : ZERO);
    const contingency = roundMoney(contingencyBase.times(pct(input.contingencyPct ?? ZERO)), input.currency);
    const knownPlanned = cost.value.knownTotal.plus(labor).plus(contingency);
    const plannedTotal = cost.value.total === null ? null : knownPlanned;
    const remaining = plannedTotal === null ? null : input.budget.minus(plannedTotal);
    rows.push({
      id: s.id, label: s.label || `Scenario ${String.fromCharCode(65 + i)}`, plan, cost: cost.value,
      labor, contingencyBase, contingency, plannedTotal, knownPlanned, remaining,
      status: remaining === null ? 'unknown' : remaining.lt(ZERO) ? 'over' : 'within',
    });
  });
  if (errors.length) return failure(errors);
  const baseline = rows.find((r) => r.plannedTotal !== null) ?? null;
  return success({
    budget: input.budget,
    baselineId: baseline?.id ?? null,
    scenarios: rows.map((r) => ({
      ...r,
      deltaVsBaseline: baseline && r.plannedTotal !== null ? r.plannedTotal.minus(baseline.plannedTotal!) : null,
    })),
  });
}
