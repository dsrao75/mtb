import { type Dec, ONE, ZERO, max, pct } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import type { QuantityPlan } from '../common';

/**
 * Lean V1.3 shared quantity rule for MT-11 to MT-20:
 *   R = N × (1 + a); Q = ceil(R / C) (zero demand → zero packages; minimum
 *   applies only to positive demand); P = Q × C; surplus = max(0, P − R).
 * Unit conversions can leave a repeating decimal in N, so the ratio is rounded
 * to 20 decimal places before the ceiling: 2/3 × 3 must give 2 packages, not 3.
 */
export const ceilSafe = (x: Dec): Dec => x.toDecimalPlaces(20).ceil();

export function planPackages(net: Dec, allowancePct: Dec, size: Dec, minimum: Dec = ZERO): QuantityPlan {
  const a = pct(allowancePct);
  const planned = net.times(ONE.plus(a));
  const packages = planned.gt(ZERO) ? max(minimum, ceilSafe(planned.div(size))) : ZERO;
  const purchased = packages.times(size);
  return {
    net,
    allowanceFraction: a,
    allowance: planned.minus(net),
    planned,
    coverage: size,
    packages,
    purchased,
    surplus: max(ZERO, purchased.minus(planned)),
  };
}

/** Material cost = round(packages × price); a blank price stays unknown. */
export const packageCost = (packages: Dec, price: Dec | null, currency: CurrencyCode): Dec | null =>
  price === null ? null : roundMoney(packages.times(price), currency);
