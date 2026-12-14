import { type Dec, ZERO, ceilDiv, floorDiv, sum } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import { type EngineOutput, type Issue, failure, issue, success } from '../common';

export const WALLPAPER_ENGINE_VERSION = '1.0.0';

export interface Wall {
  label: string;
  width: Dec;
  height: Dec;
}

export interface WallpaperInput {
  walls: Wall[];
  rollWidth: Dec; // W
  rollLength: Dec; // L
  trim: Dec; // T, top + bottom total
  match: 'random' | 'straight';
  repeat: Dec | null; // r, required for straight match
  pricePerRoll: Dec | null;
  currency: CurrencyCode;
}

export interface WallResult {
  label: string;
  strips: Dec;
  cutLength: Dec;
}

export interface CutGroup {
  cutLength: Dec;
  strips: Dec;
  stripsPerRoll: Dec;
  rolls: Dec | null; // null when infeasible
}

export interface WallpaperResult {
  walls: WallResult[];
  groups: CutGroup[];
  totalStrips: Dec;
  feasible: boolean;
  totalRolls: Dec | null;
  cost: Dec | null;
}

/**
 * MT-08. strips = ceil(width / W); cut = H + T (random) or ceil((H + T) / r) × r (straight).
 * Walls are grouped by cut length; each group: strips per roll = floor(L / cut),
 * rolls = ceil(strips / strips per roll). Groups are summed (no cross-group reuse).
 * A cut longer than the roll is infeasible — never "zero rolls".
 */
export function calculateWallpaper(input: WallpaperInput): EngineOutput<WallpaperResult> {
  const errors: Issue[] = [];
  if (input.rollWidth.lte(0)) errors.push(issue('rollWidth', 'zero_dimension', 'Roll width must be greater than zero.'));
  if (input.rollLength.lte(0)) errors.push(issue('rollLength', 'zero_dimension', 'Roll length must be greater than zero.'));
  if (input.match === 'straight' && (input.repeat === null || input.repeat.lte(0))) {
    errors.push(issue('repeat', 'repeat_required', 'Straight match needs a pattern repeat greater than zero.'));
  }
  if (input.walls.length === 0) errors.push(issue('walls', 'no_walls', 'Add at least one wall.'));
  input.walls.forEach((w, i) => {
    if (w.width.lte(0)) errors.push(issue(`walls.${i}.width`, 'zero_dimension', 'Wall width must be greater than zero.'));
    if (w.height.lte(0)) errors.push(issue(`walls.${i}.height`, 'zero_dimension', 'Wall height must be greater than zero.'));
  });
  if (errors.length) return failure(errors);

  const walls: WallResult[] = input.walls.map((w, i) => {
    const raw = w.height.plus(input.trim);
    const cutLength = input.match === 'straight' ? ceilDiv(raw, input.repeat!).times(input.repeat!) : raw;
    return { label: w.label || `Wall ${i + 1}`, strips: ceilDiv(w.width, input.rollWidth), cutLength };
  });

  const byCut = new Map<string, CutGroup>();
  for (const w of walls) {
    const key = w.cutLength.toFixed();
    const g = byCut.get(key);
    if (g) g.strips = g.strips.plus(w.strips);
    else byCut.set(key, { cutLength: w.cutLength, strips: w.strips, stripsPerRoll: ZERO, rolls: null });
  }
  const groups = [...byCut.values()].sort((a, b) => b.cutLength.comparedTo(a.cutLength));
  for (const g of groups) {
    g.stripsPerRoll = floorDiv(input.rollLength, g.cutLength);
    g.rolls = g.stripsPerRoll.gt(ZERO) ? ceilDiv(g.strips, g.stripsPerRoll) : null;
  }
  const feasible = groups.every((g) => g.rolls !== null);
  const totalRolls = feasible ? sum(groups.map((g) => g.rolls!)) : null;
  return success({
    walls,
    groups,
    totalStrips: sum(walls.map((w) => w.strips)),
    feasible,
    totalRolls,
    cost: totalRolls === null || input.pricePerRoll === null ? null : roundMoney(totalRolls.times(input.pricePerRoll), input.currency),
  });
}
