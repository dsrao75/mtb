import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt } from './fmt';
import { useForm } from '@/components/forms/FormContext';
import { Advanced, Checkbox, FieldGroup, NumberField, Row, SelectField, TextField } from '@/components/forms/Fields';
import { CompareTable, Metric, MetricGrid, Notice, Pill, StatusBanner } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { areaUnit, currency, num, numOrZero, optNum, parseForm, taxable, text, unitSystem } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateSupplierQuotes, SUPPLIER_QUOTES_ENGINE_VERSION } from '@/engines/pricing/supplierQuotes';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import { AREA_LABEL, AREA_OF, AREA_UNITS, convertAreaText, type AreaUnit, type UnitSystem } from '@/utils/units';
import { uid } from '@/utils/path';
import type { Issue } from '@/engines/common';

interface Q { id: string; supplier: string; coverage: string; coverageUnit: AreaUnit; packQuantity: string; unitPrice: string; minimumOrder: string; discount: string; freight: string; fees: string; taxRate: string; leadTime: string; returnTerms: string; comparable: boolean }
type State = { specification: string; net: string; allowance: string; unit: UnitSystem; currency: CurrencyCode; taxable: { material: boolean; delivery: boolean; fees: boolean }; quotes: Q[] };

const newQ = (supplier = ''): Q => ({ id: uid('q'), supplier, coverage: '', coverageUnit: 'ft2', packQuantity: '1', unitPrice: '', minimumOrder: '', discount: '', freight: '', fees: '', taxRate: '', leadTime: '', returnTerms: '', comparable: false });
const initial = (): State => ({ specification: '', net: '', allowance: '0', unit: 'ft', currency: 'USD', taxable: { material: true, delivery: false, fees: false }, quotes: [newQ(), newQ()] });
const example = (): State => ({
  ...initial(), specification: 'Porcelain tile 12×24, matte, grade 1', net: '100', allowance: '0',
  quotes: [
    { ...newQ('Supplier A'), coverage: '10', unitPrice: '30', freight: '50', fees: '0', taxRate: '0', leadTime: '3 days', returnTerms: '30 days, unopened', comparable: true },
    { ...newQ('Supplier B'), coverage: '20', unitPrice: '65', freight: '0', fees: '0', taxRate: '0', leadTime: '10 days', returnTerms: 'No returns on special orders', comparable: true },
  ],
});

const qSchema = z.object({
  id: z.string(), supplier: text(60), coverage: num({ label: 'Coverage per unit', positive: true }), coverageUnit: areaUnit,
  packQuantity: num({ label: 'Order multiple', kind: 'count', positive: true }), unitPrice: optNum({ label: 'Unit price', kind: 'money' }),
  minimumOrder: numOrZero({ label: 'Minimum order', kind: 'count' }), discount: numOrZero({ label: 'Discount', kind: 'money' }),
  freight: optNum({ label: 'Freight', kind: 'money' }), fees: optNum({ label: 'Other fees', kind: 'money' }), taxRate: optNum({ label: 'Tax rate', kind: 'percent' }),
  leadTime: text(60), returnTerms: text(120), comparable: z.boolean(),
});
const schema = z.object({ specification: text(160), net: num({ label: 'Net requirement' }), allowance: num({ label: 'Allowance', kind: 'percent' }), unit: unitSystem, currency, taxable, quotes: z.array(qSchema).min(2).max(10) });

export const ASSUMPTIONS = [
  'Every quote is normalized to the requirement’s unit and calculated independently.',
  'Units = max(minimum order, ceil(R ÷ coverage)), rounded up to the order multiple.',
  'Total = units × price − discount + freight + fees + tax (rounded per line).',
  'A quote with any unknown charge is incomplete; no definitive winner is named while any comparable quote is incomplete.',
  'Lead time and return terms are shown alongside, never hidden inside a score.',
  'There is no automated supplier selection, scraping, request-for-quote or ordering.',
];

function QuotesEditor({ sym }: { sym: string }) {
  const f = useForm();
  const s = f.state as State;
  return (
    <div className="space-y-3">
      {s.quotes.map((q, i) => {
        const name = q.supplier || `Quote ${String.fromCharCode(65 + i)}`;
        const switchUnit = (to: AreaUnit) => f.set(`quotes.${i}`, { ...q, coverageUnit: to, coverage: convertAreaText(q.coverage, q.coverageUnit, to) });
        return (
          <fieldset key={q.id} className="rounded-[10px] border border-slate-200 p-3 sm:p-4">
            <legend className="px-1 text-sm font-semibold text-navy-900">{name}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField path={`quotes.${i}.supplier`} label="Supplier" placeholder={`Quote ${String.fromCharCode(65 + i)}`} maxLength={60} />
              <NumberField path={`quotes.${i}.unitPrice`} label="Unit price" unit={sym} />
              <NumberField path={`quotes.${i}.coverage`} label="Coverage per unit" unit={AREA_LABEL[q.coverageUnit]} />
              <SelectField path={`quotes.${i}.coverageUnit`} label="Quoted in" options={AREA_UNITS.map((u) => ({ value: u, label: AREA_LABEL[u] }))} onSelect={switchUnit} />
              <NumberField path={`quotes.${i}.freight`} label="Freight" unit={sym} hint="Blank = unknown." />
              <TextField path={`quotes.${i}.leadTime`} label="Lead time" placeholder="e.g. 5 days" maxLength={60} />
            </div>
            <div className="mt-3">
              <Advanced title="Minimums, discount, fees, tax & terms">
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberField path={`quotes.${i}.minimumOrder`} label="Minimum order" unit="units" hint="Blank = none." />
                  <NumberField path={`quotes.${i}.packQuantity`} label="Order multiple" unit="units" hint="Sold in multiples of…" />
                  <NumberField path={`quotes.${i}.discount`} label="Discount" unit={sym} hint="Blank = none." />
                  <NumberField path={`quotes.${i}.fees`} label="Other fees" unit={sym} hint="Blank = unknown." />
                  <NumberField path={`quotes.${i}.taxRate`} label="Tax rate" unit="%" hint="Blank = unknown." />
                </div>
                <TextField path={`quotes.${i}.returnTerms`} label="Return terms" placeholder="e.g. 30 days unopened, 15% restocking" />
              </Advanced>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <Checkbox path={`quotes.${i}.comparable`} label="Matches the common specification" hint="Same grade, size, finish and brand line." />
              {s.quotes.length > 2 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => f.set('quotes', s.quotes.filter((_, k) => k !== i))} aria-label={`Remove ${name}`}>Remove</button>}
            </div>
          </fieldset>
        );
      })}
      {s.quotes.length < 10 && <button type="button" className="btn btn-ghost w-full border-dashed" onClick={() => f.set('quotes', [...s.quotes, { ...newQ(), coverageUnit: AREA_OF[s.unit] }])}>+ Add quote ({s.quotes.length}/10)</button>}
    </div>
  );
}

export default function SupplierQuotes() {
  const form = useToolForm<State>({ toolId: 'MT-06', initial, example, unitPaths: { area: ['net'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const out = calculateSupplierQuotes({
      net: v.net, allowancePct: v.allowance, requirementUnit: AREA_OF[v.unit], taxable: v.taxable, currency: v.currency,
      quotes: v.quotes.map((q) => ({ ...q, taxRatePct: q.taxRate })),
    });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const byId = new Map(r.quotes.map((q) => [q.id, q]));
    const winners = r.ranking?.winners ?? [];
    const names = winners.map((id) => byId.get(id)!.supplier);
    let headline: string;
    if (r.definitive && r.ranking) headline = r.ranking.tie ? `Tie: ${names.join(', ')} at ${f.m(r.ranking.ordered[0]!.value)}` : `${names[0]} is lowest${r.savings ? ` — saves ${f.m(r.savings)}` : ''}`;
    else headline = 'No definitive winner yet';
    const stateText = (st: string) => (st === 'complete' ? 'Complete' : st === 'incomplete' ? 'Incomplete' : 'Not comparable');
    const report: Report = {
      headline,
      inputs: [['Specification', v.specification || 'Not entered'], ['Net requirement', f.q(v.net)], ['Planned requirement', f.q(r.planned)]],
      sections: r.quotes.map((q) => ({ title: q.supplier, rows: [
        ['Status', stateText(q.state)], ['Units', f.n(q.units)], ['Coverage bought', f.q(q.purchased)], ['Surplus', f.q(q.surplus)],
        ['Total', q.cost.total ? f.m(q.cost.total) : `Incomplete (known ${f.m(q.cost.knownTotal)})`], ['Lead time', q.leadTime || '—'], ['Return terms', q.returnTerms || '—'],
      ] as [string, string][] })),
      warnings: [], unverified: r.notes,
    };
    const ui = (
      <div className="space-y-4">
        <StatusBanner level={r.definitive && r.ranking ? 'green' : 'amber'} title={headline}>
          {r.definitive && r.ranking ? <p>{r.ranking.tie ? 'Tied quotes are all shown. ' : ''}Based only on complete, comparable quotes. Weigh lead time and return terms yourself.</p> : <ul className="list-disc pl-4">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </StatusBanner>
        {r.ranking && (
          <MetricGrid>
            <Metric tone={r.definitive ? 'primary' : 'default'} big label={r.definitive ? 'Lowest total' : 'Lowest among complete (provisional)'} value={f.m(r.ranking.ordered[0]!.value)} sub={names.join(', ')} />
            <Metric big label="Saving vs next quote" value={r.savings ? f.m(r.savings) : '—'} sub={r.ranking.tie ? 'Tie — no saving' : r.definitive ? 'Complete and comparable' : 'Not definitive'} />
          </MetricGrid>
        )}
        <CompareTable
          caption={`Quotes for ${f.q(r.planned)}${v.specification ? ` · ${v.specification}` : ''}`}
          columns={r.quotes.map((q) => <>{q.supplier}{r.definitive && winners.includes(q.id) && <span className="block text-xs font-medium">Lowest</span>}</>)}
          highlight={r.definitive ? r.quotes.map((q, i) => (winners.includes(q.id) ? i : -1)).filter((i) => i >= 0) : []}
          rows={[
            { label: 'Status', cells: r.quotes.map((q) => <Pill tone={q.state === 'complete' ? 'teal' : 'amber'}>{stateText(q.state)}</Pill>) },
            { label: 'Units to order', cells: r.quotes.map((q) => f.n(q.units)) },
            { label: `Coverage / unit (${f.a})`, cells: r.quotes.map((q) => f.n(q.normalizedCoverage)) },
            { label: 'Surplus', cells: r.quotes.map((q) => f.q(q.surplus)) },
            { label: 'Material', cells: r.quotes.map((q) => f.m(q.cost.discountedSubtotal)) },
            { label: 'Freight', cells: r.quotes.map((q) => f.m(q.cost.delivery)) },
            { label: 'Fees + tax', cells: r.quotes.map((q) => (q.cost.fees && q.cost.tax ? f.m(q.cost.fees.plus(q.cost.tax)) : 'Unknown')) },
            { label: 'Total', strong: true, cells: r.quotes.map((q) => (q.cost.total ? f.m(q.cost.total) : 'Incomplete')) },
            { label: 'Lead time', cells: r.quotes.map((q) => q.leadTime || '—') },
            { label: 'Return terms', cells: r.quotes.map((q) => <span className="block max-w-[12rem] text-left text-xs">{q.returnTerms || '—'}</span>) },
          ]}
        />
        <Notice>Comparisons use only figures you entered. MaterialToolbox does not contact suppliers, endorse any supplier or place orders.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  return (
    <ToolShell toolId="MT-06" engineVersion={SUPPLIER_QUOTES_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Common specification">
        <TextField path="specification" label="Material specification" placeholder="e.g. 7mm LVP, 20 mil wear layer, oak" maxLength={160} />
        <Row>
          <NumberField path="net" label="Net requirement" unit={f.a} />
          <NumberField path="allowance" label="Allowance" unit="%" />
        </Row>
      </FieldGroup>
      <FieldGroup title="2 · Quotes (2–10)"><QuotesEditor sym={CURRENCIES[s.currency].symbol} /></FieldGroup>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-navy-900">Tax applies to</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Checkbox path="taxable.material" label="Material" /><Checkbox path="taxable.delivery" label="Freight" /><Checkbox path="taxable.fees" label="Other fees" />
        </div>
      </fieldset>
    </ToolShell>
  );
}
