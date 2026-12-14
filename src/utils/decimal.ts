import Decimal from 'decimal.js';

/**
 * Shared decimal configuration. All quantity and money arithmetic uses Decimal
 * (no binary floating point, no intermediate rounding). Precision of 40
 * significant digits is far beyond any realistic material quantity.
 */
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -30, toExpPos: 40 });

export { D as Decimal };
export type Dec = InstanceType<typeof D>;

export const ZERO = new D(0);
export const ONE = new D(1);
export const HUNDRED = new D(100);

export const dec = (v: Decimal.Value): Dec => new D(v);

export const max = (a: Dec, b: Dec): Dec => (a.gt(b) ? a : b);
export const min = (a: Dec, b: Dec): Dec => (a.lt(b) ? a : b);
export const sum = (values: Dec[]): Dec => values.reduce((acc, v) => acc.plus(v), ZERO);

/** Ceiling of a/b for positive b. Exact multiples do NOT round up. */
export const ceilDiv = (a: Dec, b: Dec): Dec => a.div(b).ceil();
export const floorDiv = (a: Dec, b: Dec): Dec => a.div(b).floor();

/** Convert a percentage (e.g. "10" meaning 10 %) to a fraction (0.10). */
export const pct = (p: Dec): Dec => p.div(HUNDRED);

/** JSON-safe string form used in persisted data (V1.2 §10). */
export const toPlain = (d: Dec): string => d.toFixed();
