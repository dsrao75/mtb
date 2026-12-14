import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { CostFields } from '@/components/forms/CostFields';
import { FieldGroup, NumberField, Row } from '@/components/forms/Fields';
import { CostTable, Metric, MetricGrid, Notice, StatusBanner } from '@/components/results/Results';
import { costRows, type Report } from '@/components/results/report';
import { currency, num, numOrZero, optNum, parseForm, unitSystem } from '@/schemas/fields';
import { combine, costShape, emptyCost, taxable, type CostState } from '@/schemas/shared';
import { calculateTrueCost, TRUE_COST_ENGINE_VERSION } from '@/engines/pricing/trueCost';
import { describeMissing, type Issue } from '@/engines/common';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { UnitSystem } from '@/utils/units';

type State = CostState & { net: string; purchased: string; quantity: string; price: string; discount: string; unit: UnitSystem; currency: CurrencyCode };

const initial = (): State => ({ net: '', purchased: '', quantity: '', price: '', discount: '', unit: 'ft', currency: 'USD', ...emptyCost() });
const example = (): State => ({ ...initial(), net: '275', purchased: '322', quantity: '14', price: '52', discount: '0', delivery: '75', fees: '0', taxRate: '8' });

const schema = z.object({
  net: num({ label: 'Net quantity needed' }),
  purchased: optNum({ label: 'Purchased quantity' }),
  quantity: num({ label: 'Packages or units bought', kind: 'count' }),
  price: optNum({ label: 'Price per package or unit', kind: 'money' }),
  discount: numOrZero({ label: 'Discount', kind: 'money' }),
  ...costShape, taxable, unit: unitSystem, currency,
});

export const ASSUMPTIONS = [
  'Material subtotal = quantity × price, rounded to cents.',
  'Discount is an amount taken off the material subtotal; it cannot exceed the subtotal.',
  'Tax = rate × the lines you mark as taxable (rounded taxable base), rounded once to cents.',
  'Total = discounted subtotal + delivery + other fees + tax.',
  'Effective project cost = total ÷ net quantity needed; purchased unit cost = total ÷ purchased quantity.',
  'Local tax rules are never assumed. Unknown tax shows a pre-tax subtotal only.',
];

export default function TrueMaterialCost() {
  const form = useToolForm<State>({ toolId: 'MT-03', initial, example, unitPaths: { area: ['net', 'purchased'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const out = calculateTrueCost({ net: v.net, purchased: v.purchased, quantity: v.quantity, price: v.price, discount: v.discount, delivery: v.delivery, fees: v.fees, taxRatePct: v.taxRate, taxable: v.taxable, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const c = r.cost;
    const headline = c.total ? `True cost ${f.m(c.total)} — ${f.per(r.effectiveProjectCost)} of net` : c.preTaxSubtotal ? `Pre-tax subtotal ${f.m(c.preTaxSubtotal)} — tax unknown` : `Incomplete — ${describeMissing(c.missing)} unknown`;
    const report: Report = {
      headline,
      inputs: [['Net quantity needed', f.q(v.net)], ['Purchased quantity', v.purchased ? f.q(v.purchased) : 'Not entered'], ['Packages / units', f.n(v.quantity)], ['Price each', f.m(v.price)]],
      sections: [
        { title: 'Cost breakdown', rows: costRows(c, v.currency, { quantity: v.quantity, unitPrice: v.price, taxRate: v.taxRate }) },
        { title: 'Unit costs', rows: [['Effective project cost', f.per(r.effectiveProjectCost)], ['Purchased unit cost', f.per(r.purchasedUnitCost)]] },
      ],
      warnings: v.purchased && v.purchased.lt(v.net) ? ['Purchased quantity is less than the net quantity needed.'] : [],
      unverified: c.missing.length ? [`Unknown: ${describeMissing(c.missing)}`] : [],
    };
    const ui = (
      <div className="space-y-4">
        <StatusBanner level={c.complete ? 'green' : 'amber'} title={c.complete ? 'All cost lines known' : `Cost completeness: ${r.knownLines} of 4 lines known`}>
          {c.complete ? <p>Total includes material, delivery, fees and tax as entered.</p> : <p>Unknown: {describeMissing(c.missing)}. No complete landed cost until these are entered (use 0 for none).</p>}
        </StatusBanner>
        <MetricGrid>
          <Metric tone="primary" big label={c.total ? 'True total' : c.preTaxSubtotal ? 'Pre-tax subtotal' : 'Known so far'} value={f.m(c.total ?? c.preTaxSubtotal ?? c.knownTotal)} sub={c.total ? 'Material + delivery + fees + tax' : 'Incomplete — not a landed cost'} />
          <Metric big label={`Effective cost per ${f.a}`} value={r.effectiveProjectCost ? f.per(r.effectiveProjectCost) : 'Undefined'} sub={r.effectiveProjectCost ? `Total ÷ ${f.q(v.net)} net` : v.net.isZero() ? 'Undefined at zero net' : 'Needs a complete total'} />
        </MetricGrid>
        <CostTable cost={c} currency={v.currency} quantity={v.quantity} unitPrice={v.price} taxRate={v.taxRate} />
        {r.purchasedUnitCost && <Notice>Purchased unit cost: <strong>{f.per(r.purchasedUnitCost)}</strong> across {f.q(v.purchased)} bought. Effective project cost is higher because surplus is paid for but not installed.</Notice>}
        {report.warnings.map((w) => <Notice key={w} level="amber">{w}</Notice>)}
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  const sym = CURRENCIES[s.currency].symbol;
  return (
    <ToolShell toolId="MT-03" engineVersion={TRUE_COST_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Quantities">
        <Row>
          <NumberField path="net" label="Net quantity needed" unit={f.a} hint="What the project actually covers." />
          <NumberField path="purchased" label="Purchased quantity" unit={f.a} optional hint="Total coverage bought." />
        </Row>
      </FieldGroup>
      <FieldGroup title="2 · Price">
        <Row>
          <NumberField path="quantity" label="Packages or units bought" unit="qty" />
          <NumberField path="price" label="Price per package or unit" unit={sym} />
        </Row>
        <NumberField path="discount" label="Discount amount" unit={sym} optional hint="Off the material subtotal. Blank = none." />
      </FieldGroup>
      <CostFields currency={s.currency} defaultOpen />
    </ToolShell>
  );
}
