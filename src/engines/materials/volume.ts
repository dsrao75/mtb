import { type Dec, ONE, ZERO, max, pct } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import { type EngineOutput, failure, issue, success } from '../common';
import { ceilSafe } from './plan';

export const VOLUME_ENGINE_VERSION = '1.0.0';

/** All quantities in SI: metres, m², m³, kg, kg/m³. */
export type VolumeSource =
  | { mode: 'dims'; length: Dec; width: Dec; depth: Dec }
  | { mode: 'area'; area: Dec; depth: Dec }
  | { mode: 'volume'; volume: Dec };

export type Supply =
  /** Bags of a fixed volume (m³) or weight (kg). */
  | { kind: 'bag'; measure: 'volume' | 'mass'; size: Dec }
  /** Bulk delivery: optional order increment (m³ or kg); price is per bulk unit. */
  | { kind: 'bulk'; measure: 'volume' | 'mass'; increment: Dec | null; priceUnit: Dec };

export interface VolumeInput {
  source: VolumeSource;
  allowancePct: Dec;
  /** User-entered bulk density (kg/m³); never assumed. Required to buy by weight. */
  density: Dec | null;
  supply: Supply;
  /** Per bag, or per bulk price unit (e.g. per yd³ or per ton). */
  price: Dec | null;
  currency: CurrencyCode;
}

export interface VolumeResult {
  netVolume: Dec;
  plannedVolume: Dec;
  netMass: Dec | null;
  plannedMass: Dec | null;
  measure: 'volume' | 'mass';
  /** Planned amount in the buying measure (m³ or kg). */
  planned: Dec;
  /** Bags or order increments; null for bulk without an increment. */
  packages: Dec | null;
  /** Amount bought in the buying measure (m³ or kg). */
  purchased: Dec;
  surplus: Dec;
  cost: Dec | null;
}

/** MT-12 concrete, MT-14 mulch, MT-15 gravel. Volume = area × depth; mass only from a user-entered density. */
export function calculateVolume(input: VolumeInput): EngineOutput<VolumeResult> {
  const s = input.source;
  const netVolume = s.mode === 'dims' ? s.length.times(s.width).times(s.depth) : s.mode === 'area' ? s.area.times(s.depth) : s.volume;
  const plannedVolume = netVolume.times(ONE.plus(pct(input.allowancePct)));
  const { supply } = input;
  if (supply.measure === 'mass' && input.density === null) {
    return failure([issue('density', 'density_required', 'Enter the supplier’s bulk density to buy by weight.')]);
  }
  if (input.density !== null && input.density.lte(0)) return failure([issue('density', 'zero_density', 'Bulk density must be greater than zero.')]);
  const netMass = input.density === null ? null : netVolume.times(input.density);
  const plannedMass = input.density === null ? null : plannedVolume.times(input.density);
  const planned = supply.measure === 'mass' ? plannedMass! : plannedVolume;

  const size = supply.kind === 'bag' ? supply.size : supply.increment;
  if (size !== null && size.lte(0)) return failure([issue(supply.kind === 'bag' ? 'bagSize' : 'increment', 'zero_package', 'Package size must be greater than zero.')]);
  const packages = size === null ? null : planned.gt(ZERO) ? ceilSafe(planned.div(size)) : ZERO;
  const purchased = packages === null || size === null ? planned : packages.times(size);
  let cost: Dec | null = null;
  if (input.price !== null) {
    cost = supply.kind === 'bag' ? roundMoney(packages!.times(input.price), input.currency) : roundMoney(purchased.div(supply.priceUnit).times(input.price), input.currency);
  }
  return success({ netVolume, plannedVolume, netMass, plannedMass, measure: supply.measure, planned, packages, purchased, surplus: max(ZERO, purchased.minus(planned)), cost });
}
