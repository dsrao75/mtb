import type { Dec } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import { type EngineOutput, type QuantityPlan, failure, issue, success } from '../common';
import { computeNetArea, type AreaInput, type RoomArea } from '../quantity/area';
import { packageCost, planPackages } from './plan';

export const PAINT_ENGINE_VERSION = '1.0.0';

export interface PaintInput {
  area: AreaInput;
  /** Optional ceiling area painted with the same product, in area.areaUnit. */
  ceiling: Dec | null;
  coats: Dec;
  /** Manufacturer coverage: area.areaUnit per volume unit (per coat). */
  coverage: Dec;
  allowancePct: Dec;
  /** Container size in the same volume unit as coverage. */
  container: Dec;
  price: Dec | null; // per container
  currency: CurrencyCode;
}

export interface PaintResult {
  rooms: RoomArea[];
  netArea: Dec;
  /** Plan in volume units: net = area × coats ÷ coverage; packages = containers. */
  plan: QuantityPlan;
  cost: Dec | null;
}

/** MT-11. Volume = net area × coats ÷ coverage × (1 + allowance); containers rounded up. */
export function calculatePaint(input: PaintInput): EngineOutput<PaintResult> {
  if (input.coverage.lte(0)) return failure([issue('coverage', 'zero_coverage', 'Coverage must be greater than zero.')]);
  if (input.container.lte(0)) return failure([issue('container', 'zero_package', 'Container size must be greater than zero.')]);
  if (input.coats.lt(1)) return failure([issue('coats', 'zero_count', 'Use at least 1 coat.')]);
  const area = computeNetArea(input.area);
  if (!area.ok) return failure(area.errors);
  const netArea = input.ceiling ? area.value.net.plus(input.ceiling) : area.value.net;
  const netVolume = netArea.times(input.coats).div(input.coverage);
  const plan = planPackages(netVolume, input.allowancePct, input.container);
  return success({ rooms: area.value.rooms, netArea, plan, cost: packageCost(plan.packages, input.price, input.currency) });
}
