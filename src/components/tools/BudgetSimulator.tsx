import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { useForm } from '@/components/forms/FormContext';
import { Checkbox, FieldGroup, NumberField, TextField } from '@/components/forms/Fields';
import { CompareTable, Metric, MetricGrid, Notice, Pill } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, num, numOrZero, optNum, parseForm, taxable, text, unitSystem } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateBudget, BUDGET_ENGINE_VERSION } from '@/engines/pricing/budget';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { UnitSystem } from '@/utils/units';
import { uid } from '@/utils/path';
import type { Issue } from '@/engines/common';

interface Sc { id: string; label: string; net: string; allowance: string; coverage: string; price: string; delivery: string; fees: string; taxRate: string }
type State = { budget: string; unit: UnitSystem; currency: CurrencyCode; taxable: { material: boolean; delivery: boolean; fees: boolean }; scenarios: Sc[]; contingency: string; labor: string; contingencyOnLabor: boolean };

const newSc = (label = 'A'): Sc => ({ id: uid('s'), label, net: '', allowance: '10', coverage: '', price: '', delivery: '', fees: '', taxRate: '' });
const initial = (): State => ({ budget: '', unit: 'ft', currency: 'USD', taxable: { material: true, delivery: false, fees: false }, scenarios: [newSc('A')], contingency: '', labor: '', contingencyOnLabor: false });
const example = (): State => {
  const a: Sc = { ...newSc('A'), net: '200', allowance: '10', coverage: '20', price: '50', delivery: '25', fees: '0', taxRate: '0' };
  return { ...initial(), budget: '600', scenarios: [a, { ...a, id: uid('s'), label: 'B', price: '55' }] };
};

const scSchema = z.object({
  id: z.string(), label: text(40), net: num({ label: 'Net requirement' }), allowance: num({ label: 'Allowance', kind: 'percent' }),
  coverage: num({ label: 'Coverage per package', positive: true }), price: optNum({ label: 'Package price', kind: 'money' }),
  delivery: optNum({ label: 'Delivery', kind: 'money' }), fees: optNum({ label: 'Other fees', kind: 'money' }), taxRate: optNum({ label: 'Tax rate', kind: 'percent' }),
});
const schema = z.object({
  budget: num({ label: 'Budget', kind: 'money' }), unit: unitSystem, currency, taxable, scenarios: z.array(scSchema).min(1).max(5),
  contingency: numOrZero({ label: 'Contingency', kind: 'percent' }), labor: optNum({ label: 'Labor amount', kind: 'money' }), contingencyOnLabor: z.boolean(),
});

export const ASSUMPTIONS = [
  'Each scenario is recalculated with the package and true-cost rules: packages = ceil(N × (1 + allowance) ÷ coverage).',
  'Planned total = material total + optional labor amount + contingency. Remaining = budget − planned total; a negative remaining is shown as over budget.',
  'Contingency = your % × the known cost base you select (materials, optionally labor). It is a reserve you choose, not a prediction.',
  'Labor is an amount you enter, such as a quote. There is no labor rate database.',
  'A missing price or other unknown cost blocks the budget status for that scenario.',
  'Change is measured against the first complete scenario (the baseline).',
  'The simulator never recommends cutting the required quantity or allowance to fit a budget.',
];

function ScenarioEditor({ sym, area }: { sym: string; area: string }) {
  const f = useForm();
  const s = f.state as State;
  return (
    <div className="space-y-3">
      {s.scenarios.map((sc, i) => (
        <fieldset key={sc.id} className="rounded-[10px] border border-slate-200 p-3 sm:p-4">
          <legend className="px-1 text-sm font-semibold text-navy-900">Scenario {sc.label || String.fromCharCode(65 + i)}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField path={`scenarios.${i}.label`} label="Name" maxLength={40} />
            <NumberField path={`scenarios.${i}.net`} label="Net requirement" unit={area} />
            <NumberField path={`scenarios.${i}.allowance`} label="Allowance" unit="%" />
            <NumberField path={`scenarios.${i}.coverage`} label="Coverage / pkg" unit={area} />
            <NumberField path={`scenarios.${i}.price`} label="Price / pkg" unit={sym} />
            <NumberField path={`scenarios.${i}.delivery`} label="Delivery" unit={sym} />
            <NumberField path={`scenarios.${i}.fees`} label="Other fees" unit={sym} />
            <NumberField path={`scenarios.${i}.taxRate`} label="Tax rate" unit="%" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {s.scenarios.length < 5 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => f.set('scenarios', [...s.scenarios, { ...sc, id: uid('s'), label: String.fromCharCode(65 + s.scenarios.length) }])}>Duplicate scenario</button>}
            {s.scenarios.length > 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => f.set('scenarios', s.scenarios.filter((_, k) => k !== i))}>Remove</button>}
          </div>
        </fieldset>
      ))}
      {s.scenarios.length < 5 && <button type="button" className="btn btn-ghost w-full border-dashed" onClick={() => f.set('scenarios', [...s.scenarios, newSc(String.fromCharCode(65 + s.scenarios.length))])}>+ Blank scenario ({s.scenarios.length}/5)</button>}
      <p className="text-sm text-slate-600">Blank delivery, fees or tax = unknown; enter 0 for none.</p>
    </div>
  );
}

export default function BudgetSimulator() {
  const form = useToolForm<State>({ toolId: 'MT-07', initial, example, unitPaths: { area: ['scenarios.*.net', 'scenarios.*.coverage'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const out = calculateBudget({ budget: v.budget, taxable: v.taxable, currency: v.currency, contingencyPct: v.contingency, labor: v.labor, contingencyOnLabor: v.contingencyOnLabor, scenarios: v.scenarios.map((x) => ({ ...x, allowancePct: x.allowance, taxRatePct: x.taxRate })) });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const extras = !v.contingency.isZero() || v.labor !== null;
    const within = r.scenarios.filter((x) => x.status === 'within').length;
    const headline = `${within} of ${r.scenarios.length} scenario${r.scenarios.length > 1 ? 's' : ''} within the ${f.m(r.budget)} budget`;
    const statusText = (st: string) => (st === 'within' ? 'Within budget' : st === 'over' ? 'Over budget' : 'Unknown');
    const remainingText = (x: (typeof r.scenarios)[number]) => (x.remaining === null ? 'Unknown' : x.remaining.lt(0) ? `Over by ${f.m(x.remaining.neg())}` : `${f.m(x.remaining)} left`);
    const report: Report = {
      headline, inputs: [['Budget', f.m(r.budget)], ['Labor amount', v.labor === null ? 'None' : f.m(v.labor)], ['Contingency', `${f.pct(v.contingency)} of materials${v.contingencyOnLabor ? ' and labor' : ''}`]],
      sections: r.scenarios.map((x) => ({ title: `Scenario ${x.label}`, rows: [
        ['Packages', f.n(x.plan.packages)], ['Planned requirement', f.q(x.plan.planned)], ['Material total', x.cost.total ? f.m(x.cost.total) : `Incomplete (known ${f.m(x.cost.knownTotal)})`], ['Labor', f.m(x.labor)], ['Contingency', `${f.m(x.contingency)} on ${f.m(x.contingencyBase)}`], ['Planned total', x.plannedTotal ? f.m(x.plannedTotal) : `Incomplete (known ${f.m(x.knownPlanned)})`],
        ['Budget status', `${statusText(x.status)} — ${remainingText(x)}`], ['Change vs baseline', x.deltaVsBaseline ? f.m(x.deltaVsBaseline) : '—'],
      ] as [string, string][] })),
      warnings: r.scenarios.filter((x) => x.status === 'over').map((x) => `Scenario ${x.label} is over budget.`),
      unverified: r.scenarios.filter((x) => x.status === 'unknown').map((x) => `Scenario ${x.label}: unknown ${x.cost.missing.join(', ')}.`),
    };
    const ui = (
      <div className="space-y-4">
        <MetricGrid cols={r.scenarios.length >= 3 ? 3 : 2}>
          {r.scenarios.map((x) => (
            <Metric key={x.id} tone={x.status === 'over' ? 'bad' : x.status === 'within' ? 'good' : 'muted'} label={`Scenario ${x.label}`} value={x.plannedTotal ? f.m(x.plannedTotal) : 'Incomplete'} sub={<><span aria-hidden="true">{x.status === 'over' ? '✕ ' : x.status === 'within' ? '✓ ' : '? '}</span>{remainingText(x)}</>} />
          ))}
        </MetricGrid>
        <CompareTable
          caption={`Scenarios vs ${f.m(r.budget)} budget`}
          columns={r.scenarios.map((x) => <>{x.label}{x.id === r.baselineId && <span className="block text-xs font-normal">Baseline</span>}</>)}
          rows={[
            { label: 'Status', cells: r.scenarios.map((x) => <Pill tone={x.status === 'within' ? 'teal' : x.status === 'over' ? 'red' : 'amber'}>{statusText(x.status)}</Pill>) },
            { label: 'Planned requirement', cells: r.scenarios.map((x) => f.q(x.plan.planned)) },
            { label: 'Packages', cells: r.scenarios.map((x) => f.n(x.plan.packages)) },
            { label: 'Material', cells: r.scenarios.map((x) => f.m(x.cost.materialSubtotal)) },
            { label: 'Delivery + fees + tax', cells: r.scenarios.map((x) => (x.cost.delivery && x.cost.fees && x.cost.tax ? f.m(x.cost.delivery.plus(x.cost.fees).plus(x.cost.tax)) : 'Unknown')) },
            { label: extras ? 'Material total' : 'Total', strong: !extras, cells: r.scenarios.map((x) => (x.cost.total ? f.m(x.cost.total) : 'Incomplete')) },
            ...(extras ? [
              { label: 'Labor', cells: r.scenarios.map((x) => f.m(x.labor)) },
              { label: `Contingency (${f.pct(v.contingency)})`, cells: r.scenarios.map((x) => <>{f.m(x.contingency)}<span className="block text-xs font-normal text-slate-500">on {f.m(x.contingencyBase)}{x.cost.total ? '' : ' known'}</span></>) },
              { label: 'Planned total', strong: true, cells: r.scenarios.map((x) => (x.plannedTotal ? f.m(x.plannedTotal) : `Incomplete (known ${f.m(x.knownPlanned)})`)) },
            ] : []),
            { label: 'Remaining', cells: r.scenarios.map(remainingText) },
            { label: 'Change vs baseline', cells: r.scenarios.map((x) => (x.deltaVsBaseline === null ? '—' : x.deltaVsBaseline.isZero() ? '±0' : `${x.deltaVsBaseline.gt(0) ? '+' : ''}${f.m(x.deltaVsBaseline)}`)) },
          ]}
        />
        <Notice>The simulator shows the effect of your edits. It never suggests reducing the required quantity or allowance to fit a budget.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  return (
    <ToolShell toolId="MT-07" engineVersion={BUDGET_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Budget">
        <NumberField path="budget" label="Material budget" unit={CURRENCIES[s.currency].symbol} hint="Zero is valid." />
      </FieldGroup>
      <FieldGroup title="2 · Labor and contingency">
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField path="labor" label="Labor amount" unit={CURRENCIES[s.currency].symbol} optional hint="An amount you enter, such as a quote." />
          <NumberField path="contingency" label="Contingency" unit="%" optional hint="Reserve on known costs. Blank = none." />
        </div>
        <Checkbox path="contingencyOnLabor" label="Apply contingency to labor too" />
      </FieldGroup>
      <FieldGroup title="3 · Scenarios (up to 5)"><ScenarioEditor sym={CURRENCIES[s.currency].symbol} area={f.a} /></FieldGroup>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-navy-900">Tax applies to</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Checkbox path="taxable.material" label="Material" /><Checkbox path="taxable.delivery" label="Delivery" /><Checkbox path="taxable.fees" label="Other fees" />
        </div>
      </fieldset>
    </ToolShell>
  );
}
