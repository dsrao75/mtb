import type { Dec } from '@/utils/decimal';
import { formatMoney, formatQty, type CurrencyCode } from '@/utils/money';
import { AREA_LABEL, AREA_OF, type UnitSystem } from '@/utils/units';

/** Display helpers bound to a tool's unit system and currency label. */
export function fmt(unit: UnitSystem, currency: CurrencyCode) {
  const a = AREA_LABEL[AREA_OF[unit]];
  return {
    a,
    q: (v: Dec | null) => (v === null ? '—' : `${formatQty(v)} ${a}`),
    n: (v: Dec | null) => formatQty(v),
    m: (v: Dec | null) => formatMoney(v, currency),
    per: (v: Dec | null) => (v === null ? 'Undefined' : `${formatMoney(v, currency)}/${a}`),
    pct: (v: Dec) => `${formatQty(v)}%`,
  };
}

export const plural = (n: Dec, one: string, many = `${one}s`) => (n.eq(1) ? one : many);
