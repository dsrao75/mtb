import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { FieldGroup, NumberField, Row } from '@/components/forms/Fields';
import { NumberList, newItem, type ListItem } from '@/components/forms/NumberList';
import { packageView } from '@/components/results/PackageResult';
import { currency, num, optNum, parseForm, unitSystem } from '@/schemas/fields';
import { combine, numberList } from '@/schemas/shared';
import { calculateLinear, LINEAR_ENGINE_VERSION } from '@/engines/materials/linear';
import type { Issue } from '@/engines/common';
import { CURRENCIES, formatQty, type CurrencyCode } from '@/utils/money';
import { LENGTH_LABEL, type LengthUnit, type UnitSystem } from '@/utils/units';

type State = { unit: UnitSystem; runs: ListItem[]; doors: ListItem[]; allowance: string; stockLength: string; price: string; currency: CurrencyCode };

const initial = (): State => ({ unit: 'ft', runs: [newItem()], doors: [], allowance: '10', stockLength: '', price: '', currency: 'USD' });
const example = (): State => ({ ...initial(), runs: [newItem('50')], doors: [newItem('3')], allowance: '10', stockLength: '8', price: '12' });

const schema = z.object({
  unit: unitSystem,
  runs: numberList('Wall run', 1),
  doors: numberList('Door or gap width'),
  allowance: num({ label: 'Allowance', kind: 'percent' }),
  stockLength: num({ label: 'Stock length', positive: true }),
  price: optNum({ label: 'Price per piece', kind: 'money' }),
  currency,
});

export const ASSUMPTIONS = [
  'Net length = sum of wall runs − door widths and other excluded runs.',
  'Planned length = net × (1 + allowance); pieces = ceil(planned ÷ stock length).',
  'Length only: a lower-bound estimate. Joints, corners, mitres and the length of each individual run can need extra pieces.',
  'A blank price stays unknown; the quantity is still shown.',
];

export default function TrimCalculator() {
  const form = useToolForm<State>({ toolId: 'MT-16', initial, example, unitPaths: { length: ['runs.*.value', 'doors.*.value', 'stockLength'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);
  const len = LENGTH_LABEL[s.unit as LengthUnit];
  const L = (v: Parameters<typeof formatQty>[0]) => `${formatQty(v)} ${len}`;

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const out = calculateLinear({ runs: v.runs, exclusions: v.doors, allowancePct: v.allowance, stockLength: v.stockLength, price: v.price, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const p = r.plan;
    const long = v.runs.length > 1 && r.longRuns.length > 0
      ? [`${r.longRuns.map((i) => `Run ${i + 1}`).join(', ')} ${r.longRuns.length === 1 ? 'is' : 'are'} longer than one ${L(v.stockLength)} piece and will need joints; check the pieces against each run.`]
      : [];
    return packageView({
      material: 'trim', pkg: ['piece', 'pieces'], each: `(${L(v.stockLength)} each)`, packages: p.packages, unit: len,
      net: p.net, planned: p.planned, purchased: p.purchased, surplus: p.surplus, cost: r.cost, priceLabel: 'price per piece', money: f.m,
      inputs: [
        ['Wall runs', v.runs.map((x) => formatQty(x)).join(' + ') + ` ${len}`],
        ['Doors and gaps', v.doors.length ? v.doors.map((x) => formatQty(x)).join(' + ') + ` ${len}` : 'None'],
        ['Allowance', f.pct(v.allowance)], ['Stock length', L(v.stockLength)], ['Price per piece', f.m(v.price)],
      ],
      details: [['Total runs', L(r.gross)], ['Excluded', L(r.excluded)]],
      metrics: [{ label: 'Runs − exclusions', value: L(p.net), sub: `${L(r.gross)} − ${L(r.excluded)}` }],
      warnings: long,
      unverified: ['Joints, corners and individual run lengths not laid out.'],
      limitation: 'Length-only lower-bound estimate. Joints, corners, mitres and the length of each run can need extra pieces; no cut list is produced.',
    });
  })();

  return (
    <ToolShell toolId="MT-16" engineVersion={LINEAR_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Wall runs">
        <NumberList path="runs" label="Wall runs" itemLabel="Run" unit={len} min={1} addLabel="+ Add a wall run" hint="Enter each wall, or one total perimeter." />
        <NumberList path="doors" label="Doors and other gaps (not trimmed)" itemLabel="Door or gap" unit={len} addLabel="+ Add a door or gap" />
      </FieldGroup>
      <FieldGroup title="2 · Stock">
        <Row>
          <NumberField path="stockLength" label="Stock length" unit={len} hint="Length of one piece." />
          <NumberField path="allowance" label="Allowance" unit="%" hint="Extra for cuts and mitres." />
        </Row>
        <NumberField path="price" label="Price per piece" unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
