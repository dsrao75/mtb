import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { AreaInputs, WALL_WORDS } from '@/components/forms/AreaInputs';
import { FieldGroup, NumberField, Row, SelectField } from '@/components/forms/Fields';
import { packageView } from '@/components/results/PackageResult';
import { currency, num, optNum, parseForm } from '@/schemas/fields';
import { AREA_UNIT_PATHS, areaSchema, combine, newRoom, type AreaState } from '@/schemas/shared';
import { calculatePaint, PAINT_ENGINE_VERSION } from '@/engines/materials/paint';
import type { Issue } from '@/engines/common';
import { CURRENCIES, formatQty, type CurrencyCode } from '@/utils/money';
import { LIQUID_LABEL, LIQUID_TO_L, type LiquidUnit } from '@/utils/measures';
import { parseNumber, toInputString } from '@/utils/parse';

type State = AreaState & { ceiling: string; coats: string; coverage: string; allowance: string; liquid: LiquidUnit; container: string; price: string; currency: CurrencyCode };

const initial = (): State => ({ areaMode: 'rooms', totalArea: '', rooms: [newRoom()], unit: 'ft', ceiling: '', coats: '2', coverage: '', allowance: '10', liquid: 'gal', container: '1', price: '', currency: 'USD' });
const example = (): State => ({ ...initial(), areaMode: 'total', totalArea: '400', coats: '2', coverage: '350', allowance: '10', container: '1', price: '45' });

const schema = z.object({
  ceiling: optNum({ label: 'Ceiling area' }),
  coats: num({ label: 'Coats', kind: 'count', positive: true }),
  coverage: num({ label: 'Coverage', positive: true }),
  allowance: num({ label: 'Allowance', kind: 'percent' }),
  container: num({ label: 'Container size', positive: true }),
  price: optNum({ label: 'Price per container', kind: 'money' }),
  currency,
});

export const ASSUMPTIONS = [
  'Paint needed = net area × coats ÷ coverage × (1 + allowance); containers = ceil(planned ÷ container size).',
  'Coverage is the manufacturer’s figure per coat for your surface and product; you enter it.',
  'Openings are deducted only when they sit inside the wall and do not overlap.',
  'Primer is a separate calculation with the primer’s own coverage.',
  'A blank price stays unknown; the quantity is still shown.',
];

const convert = (text: string, factor: (v: ReturnType<typeof parseNumber> & { ok: true }) => string) => {
  const p = parseNumber(text);
  return p.ok ? factor(p) : text;
};

export default function PaintCalculator() {
  const form = useToolForm<State>({ toolId: 'MT-11', initial, example, unitPaths: { area: [...AREA_UNIT_PATHS.area, 'ceiling', 'coverage'], length: AREA_UNIT_PATHS.length } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);
  const liq = LIQUID_LABEL[s.liquid];

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(areaSchema, s), parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [area, v] = parsed.data;
    const out = calculatePaint({ area, ceiling: v.ceiling, coats: v.coats, coverage: v.coverage, allowancePct: v.allowance, container: v.container, price: v.price, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const p = r.plan;
    return packageView({
      material: 'paint', pkg: ['container', 'containers'], each: `(${formatQty(v.container)} ${liq} each)`, packages: p.packages, unit: liq,
      net: p.net, planned: p.planned, purchased: p.purchased, surplus: p.surplus, cost: r.cost, priceLabel: 'price per container', money: f.m,
      inputs: [
        ['Net area painted', f.q(r.netArea)], ...(v.ceiling ? [['Includes ceiling', f.q(v.ceiling)] as [string, string]] : []),
        ['Coats', formatQty(v.coats)], ['Coverage', `${formatQty(v.coverage)} ${f.a}/${liq}`], ['Allowance', f.pct(v.allowance)],
        ['Container size', `${formatQty(v.container)} ${liq}`], ['Price per container', f.m(v.price)],
      ],
      metrics: [{ label: 'Area × coats', value: f.q(r.netArea.times(v.coats)) }],
      unverified: ['Coverage for your surface, texture and colour change to be confirmed on the product label.'],
      limitation: 'Coverage depends on the surface, texture, colour change and product. Prime new or patched surfaces as a separate calculation. No colour, finish or application advice.',
    });
  })();

  const changeLiquid = (to: LiquidUnit) => form.update((st) => {
    if (st.liquid === to) return st;
    const ratio = LIQUID_TO_L[to].div(LIQUID_TO_L[st.liquid]); // size of new unit in old units
    return {
      ...st, liquid: to,
      coverage: convert(st.coverage, (p) => toInputString(p.value.times(ratio))),
      container: convert(st.container, (p) => toInputString(p.value.div(ratio))),
    };
  });

  return (
    <ToolShell toolId="MT-11" engineVersion={PAINT_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Walls">
        <AreaInputs words={WALL_WORDS} totalLabel="Net wall area" />
        <NumberField path="ceiling" label="Ceiling area" unit={f.a} optional hint="Only if the ceiling gets the same paint; otherwise calculate it separately." />
      </FieldGroup>
      <FieldGroup title="2 · Paint">
        <Row>
          <NumberField path="coats" label="Coats" unit="coats" />
          <SelectField path="liquid" label="Paint measured in" options={[{ value: 'gal', label: 'US gallons' }, { value: 'L', label: 'Litres' }]} onSelect={changeLiquid} hint="Switching converts the values." />
        </Row>
        <Row>
          <NumberField path="coverage" label="Coverage per coat" unit={`${f.a}/${liq}`} hint="From the can or data sheet." />
          <NumberField path="allowance" label="Allowance" unit="%" />
        </Row>
        <Row>
          <NumberField path="container" label="Container size" unit={liq} />
          <NumberField path="price" label="Price per container" unit={CURRENCIES[s.currency].symbol} optional />
        </Row>
      </FieldGroup>
    </ToolShell>
  );
}
