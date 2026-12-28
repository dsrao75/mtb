import type { Dec } from './decimal';
import { parseNumber, toInputString } from './parse';
import { convertArea, convertLength, LENGTH_TO_M, type AreaUnit, type LengthUnit } from './units';

/**
 * Read a number the way people write it next to a unit: 12'6", 12 ft 6 in, 400 sq ft,
 * $45, 10%. The result is plain number text in the field's own unit, so schemas, saved
 * files and unit switches keep working with plain numbers.
 *
 * Only clear forms are read. Anything else ("20x10", "400 lb" in an area field, "12'14"")
 * comes back unchanged so validation reports it rather than guessing.
 */
export interface Entry {
  text: string;
  /** True when the number itself changed (feet and inches, another unit), so the form can show it. */
  converted: boolean;
}

const NUM = String.raw`[+-]?[\d.,][\d.,/\s-]*?`;
const FEET_INCHES = new RegExp(String.raw`^(\d[\d,]*)\s*(?:'|ft\.?|feet|foot)\s*-?\s*(\d[\d./\s-]*?)\s*(?:"|in\.?|inch(?:es)?)?$`);
const WITH_SUFFIX = new RegExp(String.raw`^(${NUM})\s*([a-z%"'][^]*)$`);

const WORDS: [RegExp, string][] = [
  [/²|\^2/g, '2'], [/³|\^3/g, '3'],
  [/\bper\b/g, '/'],
  [/\b(square|sq\.?)\s*(feet|foot|ft\.?)/g, 'ft2'], [/\b(square|sq\.?)\s*(yards?|yds?\.?)/g, 'yd2'], [/\b(square|sq\.?)\s*(met(?:er|re)s?|m)\b/g, 'm2'],
  [/\bsqft\b|\bsf\b/g, 'ft2'], [/\bsqm\b/g, 'm2'],
  [/\b(cubic|cu\.?)\s*(feet|foot|ft\.?)/g, 'ft3'], [/\b(cubic|cu\.?)\s*(yards?|yds?\.?)/g, 'yd3'], [/\b(cubic|cu\.?)\s*(met(?:er|re)s?|m)\b/g, 'm3'],
  [/\b(feet|foot|ft\.)/g, 'ft'], [/\b(inch(?:es)?|in\.)/g, 'in'], [/\b(yards?|yds)\b/g, 'yd'],
  [/\bmillimet(?:er|re)s?\b/g, 'mm'], [/\bcentimet(?:er|re)s?\b/g, 'cm'], [/\bmet(?:er|re)s?\b/g, 'm'],
  [/\b(pounds?|lbs)\b/g, 'lb'], [/\b(gallons?|gals)\b/g, 'gal'], [/\b(lit(?:er|re)s?)\b/g, 'l'], [/\btons\b/g, 'ton'], [/\bcoat\b/g, 'coats'],
];
/** One spelling per unit: "sq ft", "ft²" and "square feet" all become "ft2". */
function canon(unit: string): string {
  let u = unit.toLowerCase().trim();
  if (u === "'") return 'ft';
  if (u === '"') return 'in';
  for (const [re, to] of WORDS) u = u.replace(re, to);
  return u.replace(/\s+/g, '');
}

const isLength = (u: string): u is LengthUnit => Object.hasOwn(LENGTH_TO_M, u);
const isArea = (u: string): u is AreaUnit => u === 'ft2' || u === 'yd2' || u === 'm2';
const num = (t: string): Dec | null => { const p = parseNumber(t); return p.ok ? p.value : null; };

export function readEntry(raw: string, unit?: string): Entry {
  const asTyped: Entry = { text: raw, converted: false };
  if (!unit || !raw.trim() || parseNumber(raw).ok) return asTyped;
  const s = raw.trim().toLowerCase().replace(/[’‘′]/g, "'").replace(/[”“″]|''/g, '"');

  // Money: the field's own symbol, or a bare $ in any dollar field.
  if (/[$£€₹]$/.test(unit)) {
    const own = unit.toLowerCase();
    for (const sym of unit.endsWith('$') ? [own, '$'] : [own]) {
      const rest = s.startsWith(sym) ? s.slice(sym.length) : s.endsWith(sym) ? s.slice(0, -sym.length) : null;
      if (rest !== null && num(rest)) return { text: rest.trim(), converted: false };
    }
    return asTyped;
  }

  const field = canon(unit);
  if (isLength(field)) {
    const m = FEET_INCHES.exec(s);
    if (m) {
      const ft = num(m[1]!);
      const inches = num(m[2]!);
      if (!ft || !inches || inches.gte(12)) return asTyped;
      return { text: toInputString(convertLength(ft.times(12).plus(inches), 'in', field)), converted: true };
    }
  }

  const m = WITH_SUFFIX.exec(s);
  const v = m && num(m[1]!);
  if (!m || !v) return asTyped;
  const typed = canon(m[2]!);
  // Same unit, or just the top half of a rate ("350 sq ft" in a ft²/gal field).
  if (typed === field || (field.includes('/') && typed === field.split('/')[0])) return { text: m[1]!.trim(), converted: false };
  if (isLength(field) && isLength(typed)) return { text: toInputString(convertLength(v, typed, field)), converted: true };
  if (isArea(field) && isArea(typed)) return { text: toInputString(convertArea(v, typed, field)), converted: true };
  return asTyped;
}
