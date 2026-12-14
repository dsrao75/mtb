import { Decimal, type Dec, ZERO } from './decimal';

/** Currency is a label only: no FX conversion is ever performed (V1.2 §02). */
export const CURRENCIES = {
  USD: { symbol: '$', minor: 2, name: 'US dollar' },
  CAD: { symbol: 'CA$', minor: 2, name: 'Canadian dollar' },
  AUD: { symbol: 'A$', minor: 2, name: 'Australian dollar' },
  GBP: { symbol: '£', minor: 2, name: 'Pound sterling' },
  EUR: { symbol: '€', minor: 2, name: 'Euro' },
  INR: { symbol: '₹', minor: 2, name: 'Indian rupee' },
  NZD: { symbol: 'NZ$', minor: 2, name: 'New Zealand dollar' },
} as const;
export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

/**
 * Round money to the currency's minor unit, half-up. Called only at the documented
 * line boundaries (each cost line and each tax line), never on intermediate values.
 */
export function roundMoney(v: Dec, currency: CurrencyCode = 'USD'): Dec {
  return v.toDecimalPlaces(CURRENCIES[currency].minor, Decimal.ROUND_HALF_UP);
}

export function formatMoney(v: Dec | null, currency: CurrencyCode = 'USD'): string {
  if (v === null) return 'Unknown';
  const c = CURRENCIES[currency];
  const neg = v.lt(ZERO);
  const fixed = v.abs().toFixed(c.minor, Decimal.ROUND_HALF_UP);
  const [int, frac] = fixed.split('.');
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '−' : ''}${c.symbol}${grouped}${frac ? '.' + frac : ''}`;
}

/** Plain quantity formatting: up to `places` decimals, trailing zeros trimmed, grouped. */
export function formatQty(v: Dec | null, places = 4): string {
  if (v === null) return '—';
  const neg = v.lt(ZERO);
  const s = v.abs().toDecimalPlaces(places, Decimal.ROUND_HALF_UP).toFixed();
  const [int, frac] = s.split('.');
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const f = frac ? frac.replace(/0+$/, '') : '';
  return `${neg ? '−' : ''}${grouped}${f ? '.' + f : ''}`;
}
