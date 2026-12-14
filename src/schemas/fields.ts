import { z } from 'zod';
import type { Dec } from '@/utils/decimal';
import { parseNumber } from '@/utils/parse';
import { LIMITS, type Issue } from '@/engines/common';
import { AREA_UNITS, LENGTH_TO_M } from '@/utils/units';
import { CURRENCY_CODES } from '@/utils/money';

/**
 * Field schemas turn the user's typed text into validated Decimals (FR-01).
 * Blank optional fields become `null` = UNKNOWN (never silently zero, FR-05).
 */
export interface NumOpts {
  label: string;
  /** Kind of value, sets bounds. */
  kind?: 'quantity' | 'money' | 'count' | 'percent';
  /** Must be strictly greater than zero (coverage, dimensions). */
  positive?: boolean;
  integer?: boolean;
}

function check(raw: string, o: NumOpts, ctx: z.RefinementCtx): Dec | typeof z.NEVER {
  const p = parseNumber(raw);
  const add = (code: string, message: string) => { ctx.addIssue({ code: 'custom', message, params: { code } }); return z.NEVER; };
  if (!p.ok) {
    if (p.reason === 'division') return add('invalid', `${o.label}: a fraction cannot divide by zero.`);
    return add('invalid', `${o.label}: enter a number such as 12.5, 3/4 or 12 1/2.`);
  }
  const v = p.value;
  const kind = o.kind ?? 'quantity';
  if (v.isNegative() && !v.isZero()) return add('negative', `${o.label} cannot be negative.`);
  if (o.positive && v.isZero()) return add('zero', `${o.label} must be greater than zero.`);
  if ((o.integer || kind === 'count') && !v.isInteger()) return add('not_integer', `${o.label} must be a whole number.`);
  const limit = kind === 'money' ? LIMITS.money : kind === 'count' ? LIMITS.count : kind === 'percent' ? LIMITS.percent : LIMITS.quantity;
  if (v.gt(limit)) return add('too_large', kind === 'percent' ? `${o.label} must be ${limit}% or less.` : `${o.label} is too large to be realistic (max ${limit.toLocaleString('en-US')}).`);
  return v;
}

/** Required number. */
export const num = (o: NumOpts) =>
  z.string().transform((raw, ctx) => {
    if (raw.trim() === '') { ctx.addIssue({ code: 'custom', message: `Enter ${o.label.toLowerCase()}.`, params: { code: 'required' } }); return z.NEVER; }
    return check(raw, o, ctx);
  });

/** Optional number: blank → null (unknown). */
export const optNum = (o: NumOpts) =>
  z.string().transform((raw, ctx): Dec | null => (raw.trim() === '' ? null : check(raw, o, ctx)));

/** Optional number where blank means zero (e.g. "no discount", "no minimum"). */
export const numOrZero = (o: NumOpts) =>
  z.string().transform((raw, ctx) => (raw.trim() === '' ? check('0', o, ctx) : check(raw, o, ctx)));

export const text = (max = 120) => z.string().max(max, `Keep this under ${max} characters.`).transform((s) => s.trim());
export const areaUnit = z.enum(AREA_UNITS);
export const lengthUnit = z.enum(Object.keys(LENGTH_TO_M) as [keyof typeof LENGTH_TO_M, ...(keyof typeof LENGTH_TO_M)[]]);
export const currency = z.enum(CURRENCY_CODES as [typeof CURRENCY_CODES[number], ...typeof CURRENCY_CODES[number][]]);
export const unitSystem = z.enum(['ft', 'm', 'yd']);
export const taxable = z.object({ material: z.boolean(), delivery: z.boolean(), fees: z.boolean() });

export type ParseResult<T> = { ok: true; data: T } | { ok: false; issues: Issue[] };

/** Run a schema and map Zod issues onto form field paths. */
export function parseForm<S extends z.ZodTypeAny>(schema: S, state: unknown): ParseResult<z.output<S>> {
  const r = schema.safeParse(state);
  if (r.success) return { ok: true, data: r.data };
  return {
    ok: false,
    issues: r.error.issues.map((i) => ({
      path: i.path.map(String).join('.'),
      code: String((i as { params?: { code?: string } }).params?.code ?? i.code),
      message: i.message,
    })),
  };
}
