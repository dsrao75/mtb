import { Decimal, type Dec } from './decimal';

export type ParseOutcome = { ok: true; value: Dec } | { ok: false; reason: 'empty' | 'invalid' | 'division' | 'nonfinite' };

const DECIMAL_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
const FRACTION_RE = /^([+-]?)(\d+)\s*\/\s*(\d+)$/;
const MIXED_RE = /^([+-]?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/;

/**
 * Parse user numeric text (FR-01). Accepts:
 *   decimals       "12", "12.5", ".75"
 *   fractions      "3/4"
 *   mixed numbers  "12 1/2"  (also "12-1/2")
 * Thousands separators "1,250.5" are accepted only in the unambiguous
 * groups-of-three form. Anything else (e.g. "1.2.3", "12,5", "1e3", "abc",
 * "Infinity", "1/0") is rejected rather than guessed.
 */
export function parseNumber(raw: string): ParseOutcome {
  let s = raw.trim();
  if (s === '') return { ok: false, reason: 'empty' };
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  s = s.replace(/^([+-]?\d+)-(\d+\s*\/\s*\d+)$/, '$1 $2');

  if (DECIMAL_RE.test(s)) return finite(new Decimal(s));

  const frac = FRACTION_RE.exec(s);
  if (frac) {
    const [, sign, n, d] = frac;
    if (/^0+$/.test(d!)) return { ok: false, reason: 'division' };
    const v = new Decimal(n!).div(d!);
    return finite(sign === '-' ? v.neg() : v);
  }

  const mixed = MIXED_RE.exec(s);
  if (mixed) {
    const [, sign, w, n, d] = mixed;
    if (/^0+$/.test(d!)) return { ok: false, reason: 'division' };
    const v = new Decimal(w!).plus(new Decimal(n!).div(d!));
    return finite(sign === '-' ? v.neg() : v);
  }
  return { ok: false, reason: 'invalid' };
}

function finite(v: Dec): ParseOutcome {
  return v.isFinite() ? { ok: true, value: v } : { ok: false, reason: 'nonfinite' };
}

/** Compact display string for a decimal written back into an input. */
export function toInputString(v: Dec, places = 8): string {
  return v.toDecimalPlaces(places).toFixed().replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}
