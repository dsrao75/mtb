import type { Dec } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import { type EngineOutput, type QuantityPlan, failure, issue, planQuantity, success } from '../common';
import { computeNetArea, type AreaInput, type RoomArea } from './area';

export const FLOORING_ENGINE_VERSION = '1.0.0';

export interface FlooringInput {
  area: AreaInput;
  allowancePct: Dec;
  coverage: Dec; // manufacturer coverage per box, in area.areaUnit
  price: Dec | null; // per box
  currency: CurrencyCode;
}

export interface FlooringResult {
  rooms: RoomArea[];
  plan: QuantityPlan;
  cost: Dec | null;
}

/** MT-04. Areas are summed before allowance and whole-box rounding (same compatible product). */
export function calculateFlooring(input: FlooringInput): EngineOutput<FlooringResult> {
  if (input.coverage.lte(0)) return failure([issue('coverage', 'zero_coverage', 'Coverage per box must be greater than zero.')]);
  const area = computeNetArea(input.area);
  if (!area.ok) return failure(area.errors);
  const plan = planQuantity(area.value.net, input.allowancePct, input.coverage);
  const cost = input.price === null ? null : roundMoney(plan.packages.times(input.price), input.currency);
  return success({ rooms: area.value.rooms, plan, cost });
}
