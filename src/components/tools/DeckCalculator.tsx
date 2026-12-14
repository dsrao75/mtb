import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { FieldGroup, NumberField, Row, Segmented } from '@/components/forms/Fields';
import { packageView } from '@/components/results/PackageResult';
import { currency, num, optNum, parseForm } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateDeck, DECK_ENGINE_VERSION } from '@/engines/materials/deck';
import type { Issue } from '@/engines/common';
import type { Dec } from '@/utils/decimal';
import { CURRENCIES, formatMoney, formatQty, type CurrencyCode } from '@/utils/money';
import { fromSI, toSI, unitLabel, type MeasureKind, type MeasureSystem } from '@/utils/measures';

type State = {
  system: MeasureSystem; deckLength: string; deckWidth: string; direction: 'length' | 'width'; boardWidth: string; gap: string;
  stockLength: string; allowance: string; price: string; currency: CurrencyCode;
};

const initial = (): State => ({ system: 'imperial', deckLength: '', deckWidth: '', direction: 'length', boardWidth: '', gap: '', stockLength: '', allowance: '10', price: '', currency: 'USD' });
const example = (): State => ({ ...initial(), system: 'imperial', deckLength: '12', deckWidth: '10', boardWidth: '5.5', gap: '0.25', stockLength: '12', allowance: '10', price: '25' });
const MEASURE_PATHS: Record<string, MeasureKind> = { deckLength: 'length', deckWidth: 'length', boardWidth: 'small', gap: 'small', stockLength: 'length' };

const schema = z.object({
  deckLength: num({ label: 'Deck length' }),
  deckWidth: num({ label: 'Deck width' }),
  direction: z.enum(['length', 'width']),
  boardWidth: num({ label: 'Board face width', positive: true }),
  gap: num({ label: 'Gap between boards' }),
  stockLength: num({ label: 'Board length', positive: true }),
  allowance: num({ label: 'Allowance', kind: 'percent' }),
  price: optNum({ label: 'Price per board', kind: 'money' }),
  currency,
});

export const ASSUMPTIONS = [
  'Rows across the deck = ceil((deck width across the boards + gap) ÷ (board face width + gap)).',
  'Boards long enough for the deck: one board per row. Shorter boards: ceil(deck length ÷ board length) per row, with no offcut reuse.',
  'Boards to buy = ceil(rows × boards per row × (1 + allowance)).',
  'Rectangular decks only. Picture framing, fascia, stairs and joists are not included.',
  'A blank price stays unknown; the quantity is still shown.',
];

export default function DeckCalculator() {
  const form = useToolForm<State>({ toolId: 'MT-18', initial, example, measurePaths: MEASURE_PATHS });
  const s = form.state;
  const sys = s.system;
  const U = (k: MeasureKind) => unitLabel(k, sys);
  const money = (v: Dec | null) => formatMoney(v, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const len = (x: Dec) => toSI(x, 'length', sys);
    const along = v.direction === 'length' ? v.deckLength : v.deckWidth;
    const across = v.direction === 'length' ? v.deckWidth : v.deckLength;
    const out = calculateDeck({
      across: len(across), along: len(along), boardWidth: toSI(v.boardWidth, 'small', sys), gap: toSI(v.gap, 'small', sys),
      stockLength: len(v.stockLength), allowancePct: v.allowance, price: v.price, currency: v.currency,
    });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s, sys]);

  const view = result && (() => {
    const { r, v } = result;
    const p = r.plan;
    const lenText = (x: Dec) => `${formatQty(fromSI(x, 'length', sys))} ${U('length')}`;
    return packageView({
      material: 'deck boards', pkg: ['board', 'boards'], each: `(${formatQty(v.stockLength)} ${U('length')} each)`, packages: p.packages, unit: 'boards',
      net: p.net, planned: p.planned, purchased: p.purchased, surplus: p.surplus, cost: r.cost, priceLabel: 'price per board', money,
      inputs: [
        ['Deck', `${formatQty(v.deckLength)} × ${formatQty(v.deckWidth)} ${U('length')}`], ['Boards run along', `deck ${v.direction}`],
        ['Board face width', `${formatQty(v.boardWidth)} ${U('small')}`], ['Gap', `${formatQty(v.gap)} ${U('small')}`],
        ['Board length', `${formatQty(v.stockLength)} ${U('length')}`], ['Allowance', `${formatQty(v.allowance)}%`], ['Price per board', money(v.price)],
      ],
      details: [['Rows', formatQty(r.rows)], ['Boards per row', formatQty(r.boardsPerRow)], ['Linear requirement', lenText(r.linear)]],
      metrics: [{ label: 'Rows', value: formatQty(r.rows), sub: `${formatQty(r.boardsPerRow)} per row` }, { label: 'Linear requirement', value: lenText(r.linear) }],
      unverified: ['Joist spacing, fastening and board layout not checked.'],
      limitation: 'Deck boards only, for a rectangular deck. No framing, joist, fastener, stair or structural guidance, and offcuts are not reused.',
    });
  })();

  return (
    <ToolShell toolId="MT-18" engineVersion={DECK_ENGINE_VERSION} form={form} issues={issues} measureSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Deck">
        <Row>
          <NumberField path="deckLength" label="Deck length" unit={U('length')} />
          <NumberField path="deckWidth" label="Deck width" unit={U('length')} />
        </Row>
        <Segmented path="direction" label="Boards run along the deck’s" options={[{ value: 'length', label: 'Length' }, { value: 'width', label: 'Width' }]} />
      </FieldGroup>
      <FieldGroup title="2 · Boards">
        <Row>
          <NumberField path="boardWidth" label="Board face width" unit={U('small')} hint="Actual width, not the nominal size." />
          <NumberField path="gap" label="Gap between boards" unit={U('small')} />
        </Row>
        <Row>
          <NumberField path="stockLength" label="Board length" unit={U('length')} />
          <NumberField path="allowance" label="Allowance" unit="%" />
        </Row>
        <NumberField path="price" label="Price per board" unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
