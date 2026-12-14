import { type Dec, ZERO, pct } from '@/utils/decimal';
import { roundMoney, type CurrencyCode } from '@/utils/money';
import { type EngineOutput, type Issue, failure, issue, success } from '../common';

export const RETURNS_ENGINE_VERSION = '1.0.0';

export interface ReturnInput {
  remaining: Dec; // unopened packages on hand
  coverage: Dec | null; // per package
  price: Dec; // price paid per package
  returnCount: Dec; // eligible packages being returned
  restockingPct: Dec | null;
  shipping: Dec | null;
  retained: Dec | null; // when null, all non-returned packages are kept
  policyConfirmed: boolean;
  currency: CurrencyCode;
}

export interface ReturnResult {
  gross: Dec;
  restockingFee: Dec | null;
  shipping: Dec | null;
  net: Dec | null; // negative = returning costs money
  knownNet: Dec; // gross minus known deductions
  isNetCost: boolean;
  retained: Dec;
  retainedCoverage: Dec | null;
  unaccounted: Dec; // remaining − returned − retained
  estimateOnly: boolean;
}

/** MT-10. Refund estimate only — retailer acceptance is never guaranteed. */
export function calculateReturn(input: ReturnInput): EngineOutput<ReturnResult> {
  const errors: Issue[] = [];
  const ints: [keyof ReturnInput, Dec | null][] = [['remaining', input.remaining], ['returnCount', input.returnCount], ['retained', input.retained]];
  for (const [k, v] of ints) if (v !== null && !v.isInteger()) errors.push(issue(k, 'not_integer', 'Use a whole number of packages.'));
  if (input.returnCount.gt(input.remaining)) errors.push(issue('returnCount', 'exceeds_remaining', 'Return count cannot exceed the unopened packages remaining.'));
  const retained = input.retained ?? input.remaining.minus(input.returnCount);
  if (input.retained !== null && input.retained.plus(input.returnCount).gt(input.remaining)) {
    errors.push(issue('retained', 'exceeds_remaining', 'Retained plus returned packages cannot exceed the unopened packages remaining.'));
  }
  if (errors.length) return failure(errors);

  const gross = roundMoney(input.returnCount.times(input.price), input.currency);
  const restockingFee = input.restockingPct === null ? null : roundMoney(gross.times(pct(input.restockingPct)), input.currency);
  const shipping = input.shipping === null ? null : roundMoney(input.shipping, input.currency);
  const net = restockingFee === null || shipping === null ? null : gross.minus(restockingFee).minus(shipping);
  const knownNet = gross.minus(restockingFee ?? ZERO).minus(shipping ?? ZERO);
  return success({
    gross,
    restockingFee,
    shipping,
    net,
    knownNet,
    isNetCost: (net ?? knownNet).lt(ZERO),
    retained,
    retainedCoverage: input.coverage === null ? null : retained.times(input.coverage),
    unaccounted: input.remaining.minus(input.returnCount).minus(retained),
    estimateOnly: net === null || !input.policyConfirmed,
  });
}
