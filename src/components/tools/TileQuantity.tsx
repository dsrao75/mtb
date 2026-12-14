import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt, plural } from './fmt';
import { AreaInputs } from '@/components/forms/AreaInputs';
import { FieldGroup, NumberField, Row, Segmented, SelectField } from '@/components/forms/Fields';
import { Metric, MetricGrid, Notice, QuantityBar } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, lengthUnit, num, optNum, parseForm } from '@/schemas/fields';
import { AREA_UNIT_PATHS, areaSchema, combine, newRoom, type AreaState } from '@/schemas/shared';
import { calculateTile, TILE_ENGINE_VERSION } from '@/engines/quantity/tile';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import { convertLengthText, LENGTH_LABEL, type LengthUnit } from '@/utils/units';
import type { Issue } from '@/engines/common';

type State = AreaState & { allowance: string; coverageMode: 'coverage' | 'tiles'; coverage: string; tilesPerBox: string; tileLength: string; tileWidth: string; tileUnit: LengthUnit; price: string; currency: CurrencyCode };

const initial = (): State => ({ areaMode: 'total', totalArea: '', rooms: [newRoom()], unit: 'ft', allowance: '10', coverageMode: 'coverage', coverage: '', tilesPerBox: '', tileLength: '', tileWidth: '', tileUnit: 'in', price: '', currency: 'USD' });
const example = (): State => ({ ...initial(), totalArea: '180', allowance: '10', coverage: '8', price: '48' });

const base = z.object({ allowance: num({ label: 'Allowance', kind: 'percent' }), price: optNum({ label: 'Price per box', kind: 'money' }), currency });
const box = z.discriminatedUnion('coverageMode', [
  z.object({ coverageMode: z.literal('coverage'), coverage: num({ label: 'Coverage per box', positive: true }), tilesPerBox: optNum({ label: 'Tiles per box', kind: 'count', positive: true }) }),
  z.object({
    coverageMode: z.literal('tiles'), tilesPerBox: num({ label: 'Tiles per box', kind: 'count', positive: true }),
    tileLength: num({ label: 'Tile length', positive: true }), tileWidth: num({ label: 'Tile width', positive: true }), tileUnit: lengthUnit,
  }),
]);

export const ASSUMPTIONS = [
  'Manufacturer coverage per box is preferred — it reflects the maker’s own figure.',
  'Fallback coverage = tile length × width × tiles per box; it ignores grout joints and is approximate.',
  'Planned requirement R = net × (1 + allowance); boxes = ceil(R ÷ coverage).',
  'You choose the breakage/cut allowance and confirm batch (shade/caliber) consistency.',
];

export default function TileQuantity() {
  const form = useToolForm<State>({ toolId: 'MT-09', initial, example, unitPaths: { area: [...AREA_UNIT_PATHS.area, 'coverage'], length: AREA_UNIT_PATHS.length } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(areaSchema, s), parseForm(base, s), parseForm(box, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [area, v, b] = parsed.data;
    const out = calculateTile({
      area, allowancePct: v.allowance, price: v.price, currency: v.currency,
      box: b.coverageMode === 'coverage' ? { mode: 'coverage', coverage: b.coverage, tilesPerBox: b.tilesPerBox } : { mode: 'tiles', tilesPerBox: b.tilesPerBox, tileLength: b.tileLength, tileWidth: b.tileWidth, tileUnit: b.tileUnit },
    });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const p = r.plan;
    const headline = `Buy ${f.n(p.packages)} ${plural(p.packages, 'box', 'boxes')} of tile${r.cost ? ` — ${f.m(r.cost)}` : ''}${r.approximate ? ' (approximate coverage)' : ''}`;
    const report: Report = {
      headline,
      inputs: [['Net area', f.q(p.net)], ['Allowance', f.pct(v.allowance)], ['Coverage per box', `${f.q(p.coverage)}${r.approximate ? ' (approx., from tile size)' : ''}`], ['Price per box', f.m(v.price)]],
      sections: [{ title: 'Quantity', rows: [['Planned requirement', f.q(p.planned)], ['Boxes', f.n(p.packages)], ['Purchased coverage', f.q(p.purchased)], ['Surplus', f.q(p.surplus)], ...(r.tiles ? [['Tiles', f.n(r.tiles)] as [string, string]] : []), ['Material cost', r.cost ? f.m(r.cost) : 'Price not entered']] }],
      warnings: r.approximate ? ['Coverage derived from tile face size ignores grout joints.'] : [],
      unverified: ['Breakage allowance and batch (shade/caliber) consistency to be confirmed.'],
    };
    const ui = (
      <div className="space-y-4">
        <MetricGrid>
          <Metric tone="primary" big label="Boxes to buy" value={f.n(p.packages)} sub={`${r.tiles ? `${f.n(r.tiles)} tiles · ` : ''}covers ${f.q(p.purchased)}`} />
          <Metric big label="Material cost" value={r.cost ? f.m(r.cost) : '—'} sub={r.cost ? 'Before delivery and tax' : 'Add a price per box'} />
        </MetricGrid>
        <MetricGrid cols={3}>
          <Metric tone="muted" label="Planned requirement" value={f.q(p.planned)} />
          <Metric tone="muted" label="Coverage per box" value={f.q(p.coverage)} sub={r.approximate ? 'Approximate' : 'Manufacturer'} />
          <Metric tone="muted" label="Surplus" value={f.q(p.surplus)} />
        </MetricGrid>
        <QuantityBar net={p.net} planned={p.planned} purchased={p.purchased} unit={f.a} />
        {r.approximate && <Notice level="amber">Approximate: coverage was worked out from tile face size and ignores grout joints. Use the coverage printed on the box when you have it.</Notice>}
        <Notice>Quantity only — no layout, cut, grout or pattern optimization and no installation guarantee. Buy from one batch where possible.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  const changeTileUnit = (to: LengthUnit) => form.update((st) => ({
    ...st, tileUnit: to, tileLength: convertLengthText(st.tileLength, st.tileUnit, to), tileWidth: convertLengthText(st.tileWidth, st.tileUnit, to),
  }));

  return (
    <ToolShell toolId="MT-09" engineVersion={TILE_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Area">
        <AreaInputs />
        <NumberField path="allowance" label="Allowance" unit="%" hint="Cuts and breakage; diagonal or large-format layouts usually need more." />
      </FieldGroup>
      <FieldGroup title="2 · Box">
        <Segmented path="coverageMode" label="Coverage source" options={[{ value: 'coverage', label: 'Coverage on box' }, { value: 'tiles', label: 'Tile size × count' }]} />
        {s.coverageMode === 'coverage' ? (
          <Row>
            <NumberField path="coverage" label="Coverage per box" unit={f.a} />
            <NumberField path="tilesPerBox" label="Tiles per box" unit="tiles" optional />
          </Row>
        ) : (
          <>
            <Row>
              <NumberField path="tilesPerBox" label="Tiles per box" unit="tiles" />
              <SelectField path="tileUnit" label="Tile size unit" options={(['in', 'cm', 'mm', 'ft', 'm'] as LengthUnit[]).map((u) => ({ value: u, label: LENGTH_LABEL[u] }))} onSelect={changeTileUnit} hint="Switching converts the size." />
            </Row>
            <Row>
              <NumberField path="tileLength" label="Tile length" unit={LENGTH_LABEL[s.tileUnit]} />
              <NumberField path="tileWidth" label="Tile width" unit={LENGTH_LABEL[s.tileUnit]} />
            </Row>
          </>
        )}
        <NumberField path="price" label="Price per box" unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
