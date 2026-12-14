import { Decimal, type Dec } from './decimal';
import { parseNumber, toInputString } from './parse';

/** Exact definitions: 1 ft = 0.3048 m (FR-02), 1 ft = 12 in, 1 yd = 3 ft. */
export const LENGTH_TO_M = {
  in: new Decimal('0.0254'),
  ft: new Decimal('0.3048'),
  yd: new Decimal('0.9144'),
  mm: new Decimal('0.001'),
  cm: new Decimal('0.01'),
  m: new Decimal('1'),
} as const;
export type LengthUnit = keyof typeof LENGTH_TO_M;

export const AREA_UNITS = ['ft2', 'yd2', 'm2'] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];

/** Each area unit is the square of a length unit; this keeps dimensions consistent. */
export const AREA_BASE: Record<AreaUnit, LengthUnit> = { ft2: 'ft', yd2: 'yd', m2: 'm' };

export const LENGTH_LABEL: Record<LengthUnit, string> = { in: 'in', ft: 'ft', yd: 'yd', mm: 'mm', cm: 'cm', m: 'm' };
export const AREA_LABEL: Record<AreaUnit, string> = { ft2: 'ft²', yd2: 'yd²', m2: 'm²' };
export const AREA_NAME: Record<AreaUnit, string> = { ft2: 'square feet', yd2: 'square yards', m2: 'square metres' };

export function convertLength(v: Dec, from: LengthUnit, to: LengthUnit): Dec {
  if (from === to) return v;
  return v.times(LENGTH_TO_M[from]).div(LENGTH_TO_M[to]);
}

export function areaFactorToM2(u: AreaUnit): Dec {
  const f = LENGTH_TO_M[AREA_BASE[u]];
  return f.times(f);
}

export function convertArea(v: Dec, from: AreaUnit, to: AreaUnit): Dec {
  if (from === to) return v;
  return v.times(areaFactorToM2(from)).div(areaFactorToM2(to));
}

/** Area of a rectangle whose sides are in `len`, expressed in `area` units. */
export function rectArea(a: Dec, b: Dec, len: LengthUnit, area: AreaUnit): Dec {
  const f = LENGTH_TO_M[len];
  return a.times(f).times(b.times(f)).div(areaFactorToM2(area));
}

/**
 * Switching units converts the user's typed values (FR-02) rather than relabelling.
 * Text that does not parse is left untouched so validation can still flag it.
 */
export function convertLengthText(text: string, from: LengthUnit, to: LengthUnit): string {
  const p = parseNumber(text);
  return p.ok ? toInputString(convertLength(p.value, from, to)) : text;
}

export function convertAreaText(text: string, from: AreaUnit, to: AreaUnit): string {
  const p = parseNumber(text);
  return p.ok ? toInputString(convertArea(p.value, from, to)) : text;
}

/** Paired length/area unit systems used by area-based tools. */
export type UnitSystem = 'ft' | 'm' | 'yd';
export const AREA_OF: Record<UnitSystem, AreaUnit> = { ft: 'ft2', m: 'm2', yd: 'yd2' };
