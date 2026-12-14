import { type Dec, ONE, ZERO } from '@/utils/decimal';
import type { CurrencyCode } from '@/utils/money';
import { type EngineOutput, type QuantityPlan, failure, issue, success } from '../common';
import { ceilSafe, packageCost, planPackages } from './plan';

export const DECK_ENGINE_VERSION = '1.0.0';

/** All lengths in metres. */
export interface DeckInput {
  /** Deck dimension across the boards. */
  across: Dec;
  /** Deck dimension along the boards. */
  along: Dec;
  boardWidth: Dec;
  gap: Dec;
  stockLength: Dec;
  allowancePct: Dec;
  price: Dec | null; // per board
  currency: CurrencyCode;
}

export interface DeckResult {
  rows: Dec;
  boardsPerRow: Dec;
  /** Linear requirement = rows × length along the boards. */
  linear: Dec;
  /** Plan in boards: net = rows × boards per row. */
  plan: QuantityPlan;
  cost: Dec | null;
}

/**
 * MT-18. Rows = ceil((across + gap) ÷ (board width + gap)). Stock at least as long as the deck:
 * one board per row; otherwise a conservative ceil(along ÷ stock) per row, with no offcut reuse.
 */
export function calculateDeck(input: DeckInput): EngineOutput<DeckResult> {
  if (input.boardWidth.lte(0)) return failure([issue('boardWidth', 'zero_dimension', 'Board width must be greater than zero.')]);
  if (input.stockLength.lte(0)) return failure([issue('stockLength', 'zero_package', 'Board length must be greater than zero.')]);
  const empty = input.across.isZero() || input.along.isZero();
  const rows = empty ? ZERO : ceilSafe(input.across.plus(input.gap).div(input.boardWidth.plus(input.gap)));
  const boardsPerRow = input.stockLength.gte(input.along) ? ONE : ceilSafe(input.along.div(input.stockLength));
  const plan = planPackages(rows.times(boardsPerRow), input.allowancePct, ONE);
  return success({ rows, boardsPerRow, linear: rows.times(input.along), plan, cost: packageCost(plan.packages, input.price, input.currency) });
}
