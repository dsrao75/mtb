import { type Dec, ZERO, ceilDiv, max } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import { convertArea, type AreaUnit } from '@/utils/units';
import {
  type CostBreakdown, type EngineOutput, type Issue, type Ranking, type TaxableLines,
  costBreakdown, failure, issue, perUnit, plannedRequirement, rankAscending, success,
} from '../common';

export const SUPPLIER_QUOTES_ENGINE_VERSION = '1.0.0';

export interface Quote {
  id: string;
  supplier: string;
  coverage: Dec; // per sellable unit, in coverageUnit
  coverageUnit: AreaUnit;
  packQuantity: Dec; // units must be ordered in multiples of this
  unitPrice: Dec | null;
  minimumOrder: Dec; // units
  discount: Dec;
  freight: Dec | null;
  fees: Dec | null;
  taxRatePct: Dec | null;
  leadTime: string;
  returnTerms: string;
  comparable: boolean;
}

export interface SupplierQuotesInput {
  net: Dec;
  allowancePct: Dec;
  requirementUnit: AreaUnit;
  taxable: TaxableLines;
  currency: CurrencyCode;
  quotes: Quote[];
}

export interface QuoteResult {
  id: string;
  supplier: string;
  normalizedCoverage: Dec;
  units: Dec;
  purchased: Dec;
  surplus: Dec;
  cost: CostBreakdown;
  effectiveCost: Dec | null;
  leadTime: string;
  returnTerms: string;
  state: 'complete' | 'incomplete' | 'unconfirmed';
}

export interface SupplierQuotesResult {
  planned: Dec;
  quotes: QuoteResult[];
  /** Lowest complete total among comparable quotes. */
  ranking: Ranking | null;
  /** True only when every comparable quote is complete and at least two are comparable. */
  definitive: boolean;
  /** Savings of the sole winner versus the next-lowest complete quote. */
  savings: Dec | null;
  notes: string[];
}

/**
 * MT-06. Quotes are normalized to the requirement's unit and computed independently
 * (MT-02/03 rules). Lead time and return terms are displayed, never scored.
 * No automated supplier selection, scraping, RFQ or ordering.
 */
export function calculateSupplierQuotes(input: SupplierQuotesInput): EngineOutput<SupplierQuotesResult> {
  if (input.quotes.length < 2 || input.quotes.length > 10) {
    return failure([issue('quotes', 'quote_count', 'Compare between 2 and 10 quotes.')]);
  }
  const R = plannedRequirement(input.net, input.allowancePct);
  const errors: Issue[] = [];
  const quotes: QuoteResult[] = [];

  input.quotes.forEach((q, i) => {
    const p = `quotes.${i}`;
    if (q.coverage.lte(0)) { errors.push(issue(`${p}.coverage`, 'zero_coverage', 'Coverage must be greater than zero.')); return; }
    if (!q.packQuantity.isInteger() || q.packQuantity.lt(1)) { errors.push(issue(`${p}.packQuantity`, 'invalid_pack', 'Order multiple must be a whole number of at least 1.')); return; }
    if (!q.minimumOrder.isInteger()) { errors.push(issue(`${p}.minimumOrder`, 'not_integer', 'Minimum order must be a whole number.')); return; }
    const C = convertArea(q.coverage, q.coverageUnit, input.requirementUnit);
    let units = R.gt(ZERO) ? max(q.minimumOrder, ceilDiv(R, C)) : ZERO;
    units = ceilDiv(units, q.packQuantity).times(q.packQuantity);
    const cost = costBreakdown({
      quantity: units, unitPrice: q.unitPrice, discount: q.discount, delivery: q.freight, fees: q.fees,
      taxRatePct: q.taxRatePct, taxable: input.taxable, currency: input.currency,
    });
    if (!cost.ok) { errors.push(...cost.errors.map((e) => ({ ...e, path: `${p}.${e.path}` }))); return; }
    const purchased = units.times(C);
    quotes.push({
      id: q.id, supplier: q.supplier || `Quote ${String.fromCharCode(65 + i)}`,
      normalizedCoverage: C, units, purchased, surplus: purchased.minus(R),
      cost: cost.value, effectiveCost: perUnit(cost.value.total, input.net),
      leadTime: q.leadTime, returnTerms: q.returnTerms,
      state: !q.comparable ? 'unconfirmed' : cost.value.complete ? 'complete' : 'incomplete',
    });
  });
  if (errors.length) return failure(errors);

  const comparable = quotes.filter((q) => q.state !== 'unconfirmed');
  const complete = comparable.filter((q) => q.state === 'complete');
  const ranking = rankAscending(complete.map((q) => ({ id: q.id, label: q.supplier, value: q.cost.total! })));
  const definitive = comparable.length >= 2 && complete.length === comparable.length;
  let savings: Dec | null = null;
  if (ranking && !ranking.tie && ranking.ordered.length >= 2) savings = ranking.ordered[1]!.value.minus(ranking.ordered[0]!.value);

  const notes: string[] = [];
  for (const q of quotes) {
    if (q.state === 'unconfirmed') notes.push(`${q.supplier}: not confirmed as the same specification, so it is not compared.`);
    if (q.state === 'incomplete') notes.push(`${q.supplier}: missing ${q.cost.missing.join(', ')}; total is incomplete.`);
  }
  if (!definitive && comparable.length >= 2) notes.push('No definitive winner until every comparable quote is complete.');
  if (comparable.length < 2) notes.push('Confirm at least two quotes as comparable to compare totals.');

  return success({ planned: R, quotes, ranking, definitive, savings, notes });
}
