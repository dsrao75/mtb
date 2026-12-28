import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { AreaInputs, WALL_WORDS } from '@/components/forms/AreaInputs';
import { FieldGroup, NumberField, Row, TextField } from '@/components/forms/Fields';
import { packageView } from '@/components/results/PackageResult';
import { currency, num, optNum, parseForm, text } from '@/schemas/fields';
import { AREA_UNIT_PATHS, areaSchema, combine, newRoom, type AreaState } from '@/schemas/shared';
import { calculateAreaCoverage, AREA_COVERAGE_ENGINE_VERSION } from '@/engines/materials/areaCoverage';
import type { ToolId } from '@/config/tools';
import type { Issue } from '@/engines/common';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import { AREA_OF, LENGTH_LABEL, rectArea, type LengthUnit } from '@/utils/units';

/** MT-13 drywall, MT-17 insulation, MT-19 grout, MT-20 tile adhesive: one form, four configurations. */
export type AreaToolKind = 'drywall' | 'insulation' | 'grout' | 'adhesive';

interface Config {
  toolId: ToolId;
  material: string;
  pkg: [string, string];
  walls: boolean;
  ceiling: boolean;
  /** Drywall: coverage = sheet length × width. */
  sheet: boolean;
  coverageLabel: string;
  coverageHint: string;
  labelField?: { label: string; placeholder: string };
  example: { area: string; allowance: string; coverage?: string; sheet?: [string, string]; price: string };
  limitation: string;
  unverified: string;
}

export const AREA_TOOLS: Record<AreaToolKind, Config> = {
  drywall: {
    toolId: 'MT-13', material: 'drywall', pkg: ['sheet', 'sheets'], walls: true, ceiling: true, sheet: true,
    coverageLabel: 'Sheet', coverageHint: 'Use one board type per calculation.',
    example: { area: '320', allowance: '10', sheet: ['8', '4'], price: '15' },
    limitation: 'Area-based estimate only. Actual layout, seams, orientation and offcuts may increase the sheet count. Calculate different board types (e.g. moisture-resistant) separately. No installation or code guidance.',
    unverified: 'Sheet layout and offcut use not checked.',
  },
  insulation: {
    toolId: 'MT-17', material: 'insulation', pkg: ['package', 'packages'], walls: true, ceiling: false, sheet: false,
    coverageLabel: 'Coverage per package', coverageHint: 'From the package label, for the same product and thickness.',
    labelField: { label: 'Product label (optional)', placeholder: 'e.g. R-13, 3.5 in batts' },
    example: { area: '200', allowance: '10', coverage: '40', price: '45' },
    limitation: 'Quantity only. Thickness and R-value labels are for matching products, not a thermal, energy or building-code assessment.',
    unverified: 'Product suitability and code requirements not checked.',
  },
  grout: {
    toolId: 'MT-19', material: 'grout', pkg: ['bag', 'bags'], walls: false, ceiling: false, sheet: false,
    coverageLabel: 'Coverage per bag', coverageHint: 'The manufacturer’s figure for your tile size, joint width and depth.',
    labelField: { label: 'Tile and joint (optional)', placeholder: 'e.g. 12×24 in tile, 1/8 in joint' },
    example: { area: '180', allowance: '10', coverage: '60', price: '22' },
    limitation: 'Coverage changes with tile size, joint width and depth, and product. Use the coverage the manufacturer gives for your exact tile and joint; no densities or yields are assumed.',
    unverified: 'Coverage must match your tile size and joint.',
  },
  adhesive: {
    toolId: 'MT-20', material: 'tile adhesive', pkg: ['bag', 'bags'], walls: false, ceiling: false, sheet: false,
    coverageLabel: 'Coverage per bag', coverageHint: 'The manufacturer’s figure for your trowel notch, substrate and tile.',
    labelField: { label: 'Trowel and substrate (optional)', placeholder: 'e.g. 1/4 × 3/8 in notch on concrete' },
    example: { area: '180', allowance: '10', coverage: '50', price: '28' },
    limitation: 'Coverage varies with trowel notch, substrate flatness, tile size and back-buttering, which can use noticeably more. There is no universal default; use the manufacturer’s coverage.',
    unverified: 'Coverage must match your trowel, substrate and method.',
  },
};

export const areaToolAssumptions = (k: AreaToolKind): string[] => {
  const c = AREA_TOOLS[k];
  return [
    c.sheet ? 'Sheet area = sheet length × sheet width.' : `${c.coverageLabel} is the manufacturer’s figure, entered by you.`,
    `Planned area R = net area × (1 + allowance); ${c.pkg[1]} = ceil(R ÷ ${c.sheet ? 'sheet area' : 'coverage'}).`,
    ...(c.walls ? ['Openings are deducted only when they are inside the wall and do not overlap.'] : []),
    'Allowance is extra you choose for cuts and waste; it is not measured waste.',
    'A blank price stays unknown; the quantity is still shown.',
  ];
};

type State = AreaState & { ceiling: string; coverage: string; sheetLength: string; sheetWidth: string; allowance: string; productLabel: string; price: string; currency: CurrencyCode };

export default function AreaCoverageTool({ kind }: { kind: AreaToolKind }) {
  const c = AREA_TOOLS[kind];
  const initial = (): State => ({ areaMode: c.walls ? 'rooms' : 'total', totalArea: '', rooms: [newRoom()], unit: 'ft', ceiling: '', coverage: '', sheetLength: '', sheetWidth: '', allowance: '10', productLabel: '', price: '', currency: 'USD' });
  const example = (): State => ({
    ...initial(), areaMode: 'total', totalArea: c.example.area, allowance: c.example.allowance, coverage: c.example.coverage ?? '',
    sheetLength: c.example.sheet?.[0] ?? '', sheetWidth: c.example.sheet?.[1] ?? '', price: c.example.price,
  });
  const form = useToolForm<State>({
    toolId: c.toolId, initial, example,
    unitPaths: { area: [...AREA_UNIT_PATHS.area, 'ceiling', 'coverage'], length: [...AREA_UNIT_PATHS.length, 'sheetLength', 'sheetWidth'] },
  });
  const s = form.state;
  const f = fmt(s.unit, s.currency);
  const len = LENGTH_LABEL[s.unit as LengthUnit];
  const assumptions = areaToolAssumptions(kind);

  const schema = useMemo(() => z.object({
    allowance: num({ label: 'Allowance', kind: 'percent' }),
    ceiling: optNum({ label: 'Ceiling area' }),
    price: optNum({ label: `Price per ${c.pkg[0]}`, kind: 'money' }),
    productLabel: text(80),
    currency,
    ...(c.sheet
      ? { sheetLength: num({ label: 'Sheet length', positive: true }), sheetWidth: num({ label: 'Sheet width', positive: true }) }
      : { coverage: num({ label: c.coverageLabel, positive: true }) }),
  }), [c]);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(areaSchema, s), parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [area, v] = parsed.data;
    const coverage = 'sheetLength' in v ? rectArea(v.sheetLength, v.sheetWidth, s.unit as LengthUnit, AREA_OF[s.unit]) : v.coverage;
    const out = calculateAreaCoverage({ area, extraArea: c.ceiling ? v.ceiling : null, allowancePct: v.allowance, coverage, price: v.price, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s, schema, c]);

  const view = result && (() => {
    const { r, v } = result;
    const p = r.plan;
    return packageView({
      material: c.material, pkg: c.pkg, packages: p.packages, unit: f.a,
      net: p.net, planned: p.planned, purchased: p.purchased, surplus: p.surplus, cost: r.cost, priceLabel: `price per ${c.pkg[0]}`, money: f.m,
      inputs: [
        ['Net area', f.q(r.netArea)], ...(c.ceiling && v.ceiling ? [['Includes ceiling', f.q(v.ceiling)] as [string, string]] : []),
        ['Allowance', f.pct(v.allowance)], [c.sheet ? 'Sheet area' : c.coverageLabel, f.q(p.coverage)],
        ...(v.productLabel ? [['Product', v.productLabel] as [string, string]] : []), [`Price per ${c.pkg[0]}`, f.m(v.price)],
      ],
      metrics: [{ label: c.sheet ? 'Sheet area' : c.coverageLabel, value: f.q(p.coverage) }],
      unverified: [c.unverified],
      limitation: c.limitation,
    });
  })();

  return (
    <ToolShell toolId={c.toolId} engineVersion={AREA_COVERAGE_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={assumptions}>
      <FieldGroup title="1 · Area">
        <AreaInputs words={c.walls ? WALL_WORDS : undefined} totalLabel={c.walls ? 'Net wall area' : 'Net area to cover'} />
        {c.ceiling && <NumberField path="ceiling" label="Ceiling area" unit={f.a} optional hint="Only if the ceiling uses the same board; otherwise calculate it separately." />}
        <NumberField path="allowance" label="Allowance" unit="%" hint="Extra for cuts and waste." />
      </FieldGroup>
      <FieldGroup title={`2 · ${c.pkg[0].charAt(0).toUpperCase()}${c.pkg[0].slice(1)}`}>
        {c.sheet ? (
          <Row>
            <NumberField path="sheetLength" label="Sheet length" unit={len} />
            <NumberField path="sheetWidth" label="Sheet width" unit={len} />
          </Row>
        ) : (
          <NumberField path="coverage" label={c.coverageLabel} unit={f.a} hint={c.coverageHint} />
        )}
        {c.sheet && <p className="text-sm text-slate-600">{c.coverageHint}</p>}
        {c.labelField && <TextField path="productLabel" label={c.labelField.label} placeholder={c.labelField.placeholder} maxLength={80} />}
        <NumberField path="price" label={`Price per ${c.pkg[0]}`} unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
