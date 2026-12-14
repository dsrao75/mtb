import type { Dec } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import { rectArea, type LengthUnit } from '@/utils/units';
import { type EngineOutput, type QuantityPlan, failure, issue, planQuantity, success } from '../common';
import { computeNetArea, type AreaInput, type RoomArea } from './area';

export const TILE_ENGINE_VERSION = '1.0.0';

export type TileCoverage =
  | { mode: 'coverage'; coverage: Dec; tilesPerBox: Dec | null }
  | { mode: 'tiles'; tilesPerBox: Dec; tileLength: Dec; tileWidth: Dec; tileUnit: LengthUnit };

export interface TileInput {
  area: AreaInput;
  allowancePct: Dec;
  box: TileCoverage;
  price: Dec | null; // per box
  currency: CurrencyCode;
}

export interface TileResult {
  rooms: RoomArea[];
  plan: QuantityPlan;
  /** True when coverage was derived from tile face size (ignores grout joints). */
  approximate: boolean;
  tiles: Dec | null;
  cost: Dec | null;
}

/** MT-09. Manufacturer coverage preferred; face-area fallback is explicitly approximate. */
export function calculateTile(input: TileInput): EngineOutput<TileResult> {
  let coverage: Dec;
  const { box } = input;
  if (box.mode === 'coverage') {
    if (box.coverage.lte(0)) return failure([issue('coverage', 'zero_coverage', 'Coverage per box must be greater than zero.')]);
    coverage = box.coverage;
  } else {
    if (box.tileLength.lte(0)) return failure([issue('tileLength', 'zero_dimension', 'Tile length must be greater than zero.')]);
    if (box.tileWidth.lte(0)) return failure([issue('tileWidth', 'zero_dimension', 'Tile width must be greater than zero.')]);
    if (box.tilesPerBox.lte(0)) return failure([issue('tilesPerBox', 'zero_count', 'Tiles per box must be at least 1.')]);
    coverage = rectArea(box.tileLength, box.tileWidth, box.tileUnit, input.area.areaUnit).times(box.tilesPerBox);
  }
  const area = computeNetArea(input.area);
  if (!area.ok) return failure(area.errors);
  const plan = planQuantity(area.value.net, input.allowancePct, coverage);
  return success({
    rooms: area.value.rooms,
    plan,
    approximate: box.mode === 'tiles',
    tiles: box.tilesPerBox === null ? null : plan.packages.times(box.tilesPerBox),
    cost: input.price === null ? null : roundMoney(plan.packages.times(input.price), input.currency),
  });
}
