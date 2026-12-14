import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { RankTile } from './RankTiles';
import { useForm } from '@/components/forms/FormContext';
import { Checkbox, FieldGroup, NumberField, Row, TextField, Advanced } from '@/components/forms/Fields';
import { CompareTable, Notice, Pill, MetricGrid } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, num, numOrZero, optNum, parseForm, taxable, text, unitSystem } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculatePackageComparison, PACKAGE_COMPARISON_ENGINE_VERSION } from '@/engines/pricing/packageComparison';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { UnitSystem } from '@/utils/units';
import { uid } from '@/utils/path';
import type { Issue } from '@/engines/common';

interface Opt { id: string; label: string; coverage: string; price: string; minimumCount: string; delivery: string; fees: string; taxRate: string; comparable: boolean }
type State = { net: string; allowance: string; unit: UnitSystem; currency: CurrencyCode; taxable: { material: boolean; delivery: boolean; fees: boolean }; options: Opt[] };

const newOpt = (label = ''): Opt => ({ id: uid('o'), label, coverage: '', price: '', minimumCount: '', delivery: '', fees: '', taxRate: '', comparable: false });
const initial = (): State => ({ net: '', allowance: '10', unit: 'ft', currency: 'USD', taxable: { material: true, delivery: false, fees: false }, options: [newOpt('A'), newOpt('B')] });
const ex = (label: string, coverage: string, price: string, delivery: string): Opt => ({ ...newOpt(label), coverage, price, delivery, fees: '0', taxRate: '0', comparable: true });
const example = (): State => ({ ...initial(), net: '275', allowance: '10', options: [ex('A', '20', '48', '0'), ex('B', '23', '52', '75'), ex('C', '30', '69', '0')] });

const optSchema = z.object({
  id: z.string(), label: text(40),
  coverage: num({ label: 'Coverage per package', positive: true }),
  price: optNum({ label: 'Package price', kind: 'money' }),
  minimumCount: numOrZero({ label: 'Minimum packages', kind: 'count' }),
  delivery: optNum({ label: 'Delivery', kind: 'money' }),
  fees: optNum({ label: 'Other fees', kind: 'money' }),
  taxRate: optNum({ label: 'Tax rate', kind: 'percent' }),
  comparable: z.boolean(),
});
const schema = z.object({
  net: num({ label: 'Net requirement' }), allowance: num({ label: 'Allowance', kind: 'percent' }),
  unit: unitSystem, currency, taxable, options: z.array(optSchema).min(2).max(10),
});

export const ASSUMPTIONS = [
  'Every option is evaluated on its own for the same planned requirement R = N × (1 + allowance). Packages are never mixed.',
  'Packages Q = max(minimum count, ceil(R ÷ coverage)) for a positive requirement.',
  'Only options you confirm as matching the required specification are ranked.',
  'Totals are ranked only when every cost line is known; incomplete options are shown but not ranked.',
  'Lowest total, least surplus and fewest packages are separate rankings; ties list every tied option.',
];

function OptionsEditor({ sym, area }: { sym: string; area: string }) {
  const f = useForm();
  const s = f.state as State;
  return (
    <div className="space-y-3">
      {s.options.map((o, i) => {
        const name = o.label || `Option ${String.fromCharCode(65 + i)}`;
        return (
          <fieldset key={o.id} className="rounded-[10px] border border-slate-200 p-3 sm:p-4">
            <legend className="px-1 text-sm font-semibold text-navy-900">{name}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField path={`options.${i}.label`} label="Name" placeholder={String.fromCharCode(65 + i)} maxLength={40} />
              <NumberField path={`options.${i}.coverage`} label="Coverage / pkg" unit={area} />
              <NumberField path={`options.${i}.price`} label="Price / pkg" unit={sym} />
            </div>
            <div className="mt-3">
              <Advanced title="Minimum, delivery, fees & tax" summary={o.delivery === '' || o.fees === '' || o.taxRate === '' ? 'some unknown' : 'all entered'}>
                <p className="text-sm text-slate-600">Blank = unknown; 0 = none.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberField path={`options.${i}.minimumCount`} label="Minimum packages" unit="pkgs" hint="Blank = no minimum." />
                  <NumberField path={`options.${i}.delivery`} label="Delivery" unit={sym} />
                  <NumberField path={`options.${i}.fees`} label="Other fees" unit={sym} />
                  <NumberField path={`options.${i}.taxRate`} label="Tax rate" unit="%" />
                </div>
              </Advanced>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <Checkbox path={`options.${i}.comparable`} label="Same specification as required" hint="Grade, thickness, finish, wear layer…" />
              {s.options.length > 2 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => f.set('options', s.options.filter((_, k) => k !== i))} aria-label={`Remove ${name}`}>Remove</button>}
            </div>
          </fieldset>
        );
      })}
      {s.options.length < 10 && <button type="button" className="btn btn-ghost w-full border-dashed" onClick={() => f.set('options', [...s.options, newOpt(String.fromCharCode(65 + s.options.length))])}>+ Add option ({s.options.length}/10)</button>}
    </div>
  );
}

export default function PackageComparison() {
  const form = useToolForm<State>({ toolId: 'MT-02', initial, example, unitPaths: { area: ['net', 'options.*.coverage'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const out = calculatePackageComparison({
      net: v.net, allowancePct: v.allowance, taxable: v.taxable, currency: v.currency,
      options: v.options.map((o) => ({ id: o.id, label: o.label, coverage: o.coverage, price: o.price, minimumCount: o.minimumCount, delivery: o.delivery, fees: o.fees, taxRatePct: o.taxRate, comparable: o.comparable })),
    });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r } = result;
    const byId = new Map(r.options.map((o) => [o.id, o]));
    const labelOf = (id: string) => byId.get(id)!.label;
    const winners = new Set(r.lowestTotal?.winners ?? []);
    const stateText = (st: string) => (st === 'complete' ? 'Ranked' : st === 'incomplete' ? 'Incomplete' : 'Not confirmed');
    const report: Report = {
      headline: r.lowestTotal ? `Lowest known total: ${r.lowestTotal.winners.map(labelOf).join(', ')}${r.lowestTotal.tie ? ' (tie)' : ''}` : 'No option has a complete, confirmed total yet.',
      inputs: [['Net requirement', f.q(r.net)], ['Planned requirement', f.q(r.planned)]],
      sections: r.options.map((o) => ({ title: o.label, rows: [
        ['Status', stateText(o.state)], ['Packages', f.n(o.packages)], ['Purchased coverage', f.q(o.purchased)],
        ['Surplus', f.q(o.surplus)], ['Total', o.cost.total ? f.m(o.cost.total) : `Incomplete (known ${f.m(o.cost.knownTotal)})`], ['Effective cost', f.per(o.effectiveCost)],
      ] as [string, string][] })),
      warnings: [],
      unverified: r.excluded.map((e) => `${e.label}: ${e.reason}`),
    };
    const ui = (
      <div className="space-y-4">
        <MetricGrid cols={3}>
          <RankTile label="Lowest known total" ranking={r.lowestTotal} labelOf={labelOf} valueOf={(id) => f.m(byId.get(id)!.cost.total)} empty="Needs a complete, confirmed option" />
          <RankTile label="Least surplus" ranking={r.leastSurplus} labelOf={labelOf} valueOf={(id) => f.q(byId.get(id)!.surplus)} empty="Confirm options to rank" />
          <RankTile label="Fewest packages" ranking={r.fewestPackages} labelOf={labelOf} valueOf={(id) => `${f.n(byId.get(id)!.packages)} packages`} empty="Confirm options to rank" />
        </MetricGrid>
        <CompareTable
          caption={`Each option for a planned ${f.q(r.planned)}`}
          columns={r.options.map((o) => <>{o.label}{winners.has(o.id) && <span className="block text-xs font-medium">Lowest total</span>}</>)}
          highlight={r.options.map((o, i) => (winners.has(o.id) ? i : -1)).filter((i) => i >= 0)}
          rows={[
            { label: 'Status', cells: r.options.map((o) => <Pill tone={o.state === 'complete' ? 'teal' : 'amber'}>{stateText(o.state)}</Pill>) },
            { label: 'Packages', cells: r.options.map((o) => f.n(o.packages)) },
            { label: 'Purchased coverage', cells: r.options.map((o) => f.q(o.purchased)) },
            { label: 'Surplus', cells: r.options.map((o) => f.q(o.surplus)) },
            { label: 'Material', cells: r.options.map((o) => f.m(o.cost.materialSubtotal)) },
            { label: 'Delivery + fees + tax', cells: r.options.map((o) => (o.cost.delivery && o.cost.fees && o.cost.tax ? f.m(o.cost.delivery.plus(o.cost.fees).plus(o.cost.tax)) : 'Unknown')) },
            { label: 'Total', strong: true, cells: r.options.map((o) => (o.cost.total ? f.m(o.cost.total) : 'Incomplete')) },
            { label: `Cost per ${f.a} of net`, cells: r.options.map((o) => f.per(o.effectiveCost)) },
          ]}
        />
        {r.excluded.length > 0 && (
          <Notice level="amber">
            Not ranked on total: {r.excluded.map((e) => `${e.label} (${e.reason})`).join('; ')}.
          </Notice>
        )}
        <Notice>Rankings compare only what you entered. They do not account for product quality, lead time or return terms.</Notice>
      </div>
    );
    return { ui, report, announcement: report.headline };
  })();

  return (
    <ToolShell toolId="MT-02" engineVersion={PACKAGE_COMPARISON_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Common requirement">
        <Row>
          <NumberField path="net" label="Net requirement" unit={f.a} hint="Area to cover, before allowance." />
          <NumberField path="allowance" label="Allowance" unit="%" />
        </Row>
      </FieldGroup>
      <FieldGroup title="2 · Alternatives (2–10)">
        <OptionsEditor sym={CURRENCIES[s.currency].symbol} area={f.a} />
      </FieldGroup>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-navy-900">Tax applies to</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Checkbox path="taxable.material" label="Material" />
          <Checkbox path="taxable.delivery" label="Delivery" />
          <Checkbox path="taxable.fees" label="Other fees" />
        </div>
      </fieldset>
    </ToolShell>
  );
}
