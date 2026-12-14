import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt, plural } from './fmt';
import { FieldGroup, NumberField, Row, Segmented } from '@/components/forms/Fields';
import { DataTable, Metric, MetricGrid, Notice, QuantityBar, StatusBanner } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, num, optNum, parseForm } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateOverbuy, OVERBUY_ENGINE_VERSION } from '@/engines/verification/overbuyShortage';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { UnitSystem } from '@/utils/units';
import type { Issue } from '@/engines/common';

type State = { net: string; allowance: string; mode: 'coverage' | 'packages'; purchased: string; packageCount: string; coverage: string; price: string; unit: UnitSystem; currency: CurrencyCode };

const initial = (): State => ({ net: '', allowance: '10', mode: 'coverage', purchased: '', packageCount: '', coverage: '', price: '', unit: 'ft', currency: 'USD' });
const example = (): State => ({ ...initial(), net: '100', allowance: '10', mode: 'coverage', purchased: '105', coverage: '', price: '' });

const base = z.object({ net: num({ label: 'Net requirement' }), allowance: num({ label: 'Allowance', kind: 'percent' }), price: optNum({ label: 'Price per package', kind: 'money' }), currency });
const purchase = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('coverage'), purchased: num({ label: 'Purchased coverage' }), coverage: optNum({ label: 'Coverage per package', positive: true }) }),
  z.object({ mode: z.literal('packages'), packageCount: num({ label: 'Packages purchased', kind: 'count' }), coverage: num({ label: 'Coverage per package', positive: true }) }),
]);

export const ASSUMPTIONS = [
  'Planned requirement R = N × (1 + allowance); planned allowance = R − N.',
  'Shortage is reported twice: against the net requirement and against the plan.',
  'Excess beyond net is not automatically waste — it may be your allowance being used for cuts.',
  'Additional packages are shown only when coverage per package is known.',
  'Actual installation waste is never inferred.',
];

export default function OverbuyShortage() {
  const form = useToolForm<State>({ toolId: 'MT-05', initial, example, unitPaths: { area: ['net', 'purchased', 'coverage'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(base, s), parseForm(purchase, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v, pu] = parsed.data;
    const out = calculateOverbuy({
      net: v.net, allowancePct: v.allowance, price: v.price, currency: v.currency,
      purchase: pu.mode === 'coverage' ? { mode: 'coverage', purchased: pu.purchased, coverage: pu.coverage } : { mode: 'packages', packageCount: pu.packageCount, coverage: pu.coverage },
    });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const netShort = r.netShortage.gt(0);
    const planShort = r.plannedShortage.gt(0);
    const level = netShort ? 'red' : planShort ? 'amber' : 'green';
    const headline = netShort ? `Short of the net requirement by ${f.q(r.netShortage)}` : planShort ? `Net covered — ${f.q(r.plannedShortage)} short of your planned allowance` : `Covers the plan, ${f.q(r.excessBeyondPlan)} beyond it`;
    const report: Report = {
      headline,
      inputs: [['Net requirement', f.q(r.net)], ['Allowance', f.pct(v.allowance)], ['Purchased coverage', f.q(r.purchased)], ['Coverage per package', r.coverage ? f.q(r.coverage) : 'Not entered']],
      sections: [{ title: 'Coverage check', rows: [
        ['Planned requirement', f.q(r.planned)], ['Planned allowance', f.q(r.plannedAllowance)],
        ['Shortage vs net', f.q(r.netShortage)], ['Shortage vs plan', f.q(r.plannedShortage)],
        ['Excess beyond net', f.q(r.excessBeyondNet)], ['Excess beyond plan', f.q(r.excessBeyondPlan)],
        ['Additional packages for plan', r.additionalForPlan ? f.n(r.additionalForPlan) : 'Coverage per package needed'],
      ] }],
      warnings: netShort ? ['Purchased coverage is below the net requirement.'] : [], unverified: [],
    };
    const ui = (
      <div className="space-y-4">
        <StatusBanner level={level} title={headline}>
          {planShort && r.additionalForPlan && <p>Add {f.n(r.additionalForPlan)} {plural(r.additionalForPlan, 'package')} to reach the plan{r.additionalCost ? ` (${f.m(r.additionalCost)})` : ''}.</p>}
          {planShort && !r.additionalForPlan && <p>Enter coverage per package to see how many packages to add.</p>}
          {!planShort && <p>Excess beyond the net is your allowance at work — it is not automatically waste.</p>}
        </StatusBanner>
        <MetricGrid>
          <Metric tone={netShort ? 'bad' : 'good'} big label="Shortage vs net" value={f.q(r.netShortage)} sub={`Net ${f.q(r.net)}`} />
          <Metric tone={planShort ? 'bad' : 'good'} big label="Shortage vs plan" value={f.q(r.plannedShortage)} sub={`Planned ${f.q(r.planned)}`} />
          <Metric label="Excess beyond net" value={f.q(r.excessBeyondNet)} sub="Allowance available for cuts" />
          <Metric label="Excess beyond plan" value={f.q(r.excessBeyondPlan)} sub={r.wholeSurplusPackages?.gt(0) ? `${f.n(r.wholeSurplusPackages)} whole ${plural(r.wholeSurplusPackages, 'package')} beyond plan${r.wholeSurplusValue ? ` (${f.m(r.wholeSurplusValue)})` : ''}` : 'Planned surplus'} />
        </MetricGrid>
        <QuantityBar net={r.net} planned={r.planned} purchased={r.purchased} unit={f.a} />
        <DataTable caption="Details" rows={report.sections[0]!.rows} />
        {r.wholeSurplusPackages?.gt(0) && <Notice>Unopened whole packages beyond the plan may be returnable. <a href="/tools/material-return-surplus/">Estimate a refund →</a></Notice>}
        <Notice level="amber">Allowance is not actual waste. This tool does not measure installation waste.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  return (
    <ToolShell toolId="MT-05" engineVersion={OVERBUY_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Requirement">
        <Row>
          <NumberField path="net" label="Net requirement" unit={f.a} />
          <NumberField path="allowance" label="Planned allowance" unit="%" />
        </Row>
      </FieldGroup>
      <FieldGroup title="2 · What you bought">
        <Segmented path="mode" label="Enter purchase as" options={[{ value: 'coverage', label: 'Total coverage' }, { value: 'packages', label: 'Packages × coverage' }]} />
        {s.mode === 'coverage' ? (
          <Row>
            <NumberField path="purchased" label="Purchased coverage" unit={f.a} />
            <NumberField path="coverage" label="Coverage per package" unit={f.a} optional hint="Needed to suggest extra packages." />
          </Row>
        ) : (
          <Row>
            <NumberField path="packageCount" label="Packages purchased" unit="pkgs" />
            <NumberField path="coverage" label="Coverage per package" unit={f.a} />
          </Row>
        )}
        <NumberField path="price" label="Price per package" unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
