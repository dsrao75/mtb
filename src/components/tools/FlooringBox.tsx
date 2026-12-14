import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt, plural } from './fmt';
import { AreaInputs } from '@/components/forms/AreaInputs';
import { FieldGroup, NumberField, Row } from '@/components/forms/Fields';
import { DataTable, Metric, MetricGrid, Notice, QuantityBar } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, num, optNum, parseForm } from '@/schemas/fields';
import { AREA_UNIT_PATHS, areaSchema, combine, newRoom, type AreaState } from '@/schemas/shared';
import { calculateFlooring, FLOORING_ENGINE_VERSION } from '@/engines/quantity/flooring';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { Issue } from '@/engines/common';

type State = AreaState & { allowance: string; coverage: string; price: string; currency: CurrencyCode };

const initial = (): State => ({ areaMode: 'rooms', totalArea: '', rooms: [newRoom()], unit: 'ft', allowance: '10', coverage: '', price: '', currency: 'USD' });
const example = (): State => ({
  ...initial(),
  rooms: [{ ...newRoom('Living room'), length: '12', width: '10' }, { ...newRoom('Hall'), length: '10', width: '8' }],
  allowance: '10', coverage: '20', price: '50',
});
const schema = z.object({
  allowance: num({ label: 'Allowance', kind: 'percent' }),
  coverage: num({ label: 'Coverage per box', positive: true }),
  price: optNum({ label: 'Price per box', kind: 'money' }),
  currency,
});

export const ASSUMPTIONS = [
  'Room areas (length × width, minus valid exclusions) are summed before the allowance and box rounding.',
  'All rooms use the same compatible product; calculate different products separately.',
  'Planned requirement R = net × (1 + allowance). Boxes = ceil(R ÷ coverage per box). Exact fits are not rounded up.',
  'Coverage per box is the manufacturer figure printed on the box.',
];

export default function FlooringBox() {
  const form = useToolForm<State>({ toolId: 'MT-04', initial, example, unitPaths: { area: [...AREA_UNIT_PATHS.area, 'coverage'], length: AREA_UNIT_PATHS.length } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(areaSchema, s), parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [area, v] = parsed.data;
    const out = calculateFlooring({ area, allowancePct: v.allowance, coverage: v.coverage, price: v.price, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const p = r.plan;
    const headline = `Buy ${f.n(p.packages)} ${plural(p.packages, 'box', 'boxes')}${r.cost ? ` — ${f.m(r.cost)}` : ''}`;
    const report: Report = {
      headline,
      inputs: [
        ...r.rooms.map((rm) => [rm.label, `${f.q(rm.gross)} gross${rm.excluded.isZero() ? '' : `, −${f.q(rm.excluded)} excluded`}`] as [string, string]),
        ['Allowance', f.pct(v.allowance)], ['Coverage per box', f.q(v.coverage)], ['Price per box', f.m(v.price)],
      ],
      sections: [{ title: 'Quantity', rows: [['Net area', f.q(p.net)], ['Allowance', f.q(p.allowance)], ['Planned requirement', f.q(p.planned)], ['Boxes', f.n(p.packages)], ['Purchased coverage', f.q(p.purchased)], ['Surplus', f.q(p.surplus)], ['Material cost', r.cost ? f.m(r.cost) : 'Price not entered']] }],
      warnings: [], unverified: ['Coverage per box and product batch to be confirmed on the box label.'],
    };
    const ui = (
      <div className="space-y-4">
        <MetricGrid>
          <Metric tone="primary" big label="Boxes to buy" value={f.n(p.packages)} sub={`Covers ${f.q(p.purchased)}`} />
          <Metric big label="Material cost" value={r.cost ? f.m(r.cost) : '—'} sub={r.cost ? `${f.n(p.packages)} × ${f.m(v.price)} · before delivery & tax` : 'Add a price per box to see cost'} />
        </MetricGrid>
        <MetricGrid cols={3}>
          <Metric tone="muted" label="Net area" value={f.q(p.net)} />
          <Metric tone="muted" label="Planned (with allowance)" value={f.q(p.planned)} />
          <Metric tone="muted" label="Surplus" value={f.q(p.surplus)} sub={p.surplus.isZero() ? 'Exact fit' : undefined} />
        </MetricGrid>
        <QuantityBar net={p.net} planned={p.planned} purchased={p.purchased} unit={f.a} />
        {r.rooms.length > 0 && (
          <DataTable caption="Area by room" emphasizeLast rows={[
            ...r.rooms.map((rm) => [rm.label, rm.excluded.isZero() ? f.q(rm.net) : `${f.q(rm.gross)} − ${f.q(rm.excluded)} = ${f.q(rm.net)}`] as [string, string]),
            ['Total net area', f.q(p.net)],
          ]} />
        )}
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-slate-700">Already have a quote or a cart? Check it against this requirement.</p>
          <a href="/tools/purchase-check/" className="btn btn-accent btn-sm">Check planned purchase →</a>
        </div>
        <Notice>No layout, seam or offcut guarantee. Pattern direction, room shape and installer method can change real waste.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  return (
    <ToolShell toolId="MT-04" engineVersion={FLOORING_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Rooms"><AreaInputs /></FieldGroup>
      <FieldGroup title="2 · Product">
        <Row>
          <NumberField path="allowance" label="Allowance" unit="%" hint="Cuts and breakage; often 5–10% for straight lay." />
          <NumberField path="coverage" label="Coverage per box" unit={f.a} hint="Printed on the box." />
        </Row>
        <NumberField path="price" label="Price per box" unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
