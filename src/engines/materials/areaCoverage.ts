import type { Dec } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import { type EngineOutput, type QuantityPlan, failure, issue, success } from '../common';
import { computeNetArea, type AreaInput, type RoomArea } from '../quantity/area';
import { packageCost, planPackages } from './plan';

export const AREA_COVERAGE_ENGINE_VERSION = '1.0.0';

export interface AreaCoverageInput {
  area: AreaInput;
  /** Optional extra area of the same product (e.g. a ceiling), in area.areaUnit. */
  extraArea: Dec | null;
  allowancePct: Dec;
  /** Manufacturer coverage per package (or sheet area), in area.areaUnit. */
  coverage: Dec;
  price: Dec | null;
  currency: CurrencyCode;
}

export interface AreaCoverageResult {
  rooms: RoomArea[];
  netArea: Dec;
  plan: QuantityPlan;
  cost: Dec | null;
}

/** MT-13 drywall, MT-17 insulation, MT-19 grout, MT-20 tile adhesive: packages = ceil(net × (1 + a) ÷ coverage). */
export function calculateAreaCoverage(input: AreaCoverageInput): EngineOutput<AreaCoverageResult> {
  if (input.coverage.lte(0)) return failure([issue('coverage', 'zero_coverage', 'Coverage per package must be greater than zero.')]);
  const area = computeNetArea(input.area);
  if (!area.ok) return failure(area.errors);
  const netArea = input.extraArea ? area.value.net.plus(input.extraArea) : area.value.net;
  const plan = planPackages(netArea, input.allowancePct, input.coverage);
  return success({ rooms: area.value.rooms, netArea, plan, cost: packageCost(plan.packages, input.price, input.currency) });
}
