import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt, plural } from './fmt';
import { Checkbox, FieldGroup, NumberField, Row } from '@/components/forms/Fields';
import { DataTable, Metric, MetricGrid, Notice, StatusBanner } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, num, optNum, parseForm, unitSystem } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateReturn, RETURNS_ENGINE_VERSION } from '@/engines/returns/returnSurplus';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { UnitSystem } from '@/utils/units';
import type { Issue } from '@/engines/common';

type State = { remaining: string; coverage: string; price: string; returnCount: string; restockingPct: string; shipping: string; retained: string; policyConfirmed: boolean; unit: UnitSystem; currency: CurrencyCode };

const initial = (): State => ({ remaining: '', coverage: '', price: '', returnCount: '', restockingPct: '', shipping: '', retained: '', policyConfirmed: false, unit: 'ft', currency: 'USD' });
const example = (): State => ({ ...initial(), remaining: '5', coverage: '20', price: '50', returnCount: '3', restockingPct: '10', shipping: '20', policyConfirmed: true });

const schema = z.object({
  remaining: num({ label: 'Unopened packages remaining', kind: 'count' }), coverage: optNum({ label: 'Coverage per package', positive: true }),
  price: num({ label: 'Price paid per package', kind: 'money' }), returnCount: num({ label: 'Packages to return', kind: 'count' }),
  restockingPct: optNum({ label: 'Restocking fee', kind: 'percent' }), shipping: optNum({ label: 'Return shipping', kind: 'money' }),
  retained: optNum({ label: 'Packages to keep', kind: 'count' }), policyConfirmed: z.boolean(), unit: unitSystem, currency,
});

export const ASSUMPTIONS = [
  'Only unopened, return-eligible packages are counted; the return count cannot exceed what remains.',
  'Gross refund = packages returned × price paid per package.',
  'Restocking fee = gross × fee %, rounded to cents. Net refund = gross − fee − return shipping.',
  'A negative net is shown as a net cost of returning.',
  'If you don’t set a number to keep, all packages you don’t return are kept.',
];

export default function ReturnSurplus() {
  const form = useToolForm<State>({ toolId: 'MT-10', initial, example, unitPaths: { area: ['coverage'] } });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v] = parsed.data;
    const out = calculateReturn({ ...v });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const value = r.net ?? r.knownNet;
    const headline = r.isNetCost ? `Returning costs ${f.m(value.neg())}${r.net === null ? ' (estimate)' : ''}` : `Net refund ${f.m(value)}${r.estimateOnly ? ' (estimate only)' : ''}`;
    const report: Report = {
      headline,
      inputs: [['Unopened packages', f.n(v.remaining)], ['Returning', f.n(v.returnCount)], ['Price paid', f.m(v.price)], ['Restocking fee', v.restockingPct ? f.pct(v.restockingPct) : 'Unknown'], ['Return shipping', f.m(v.shipping)]],
      sections: [
        { title: 'Refund estimate', rows: [['Gross refund', f.m(r.gross)], ['Restocking fee', r.restockingFee ? `−${f.m(r.restockingFee)}` : 'Unknown'], ['Return shipping', r.shipping ? `−${f.m(r.shipping)}` : 'Unknown'], ['Net refund', r.net ? f.m(r.net) : `Estimate ${f.m(r.knownNet)} before unknown deductions`]] },
        { title: 'Kept for repairs', rows: [['Packages kept', f.n(r.retained)], ['Coverage kept', r.retainedCoverage ? f.q(r.retainedCoverage) : 'Coverage not entered']] },
      ],
      warnings: r.isNetCost ? ['Fees and shipping exceed the gross refund.'] : [],
      unverified: [...(v.policyConfirmed ? [] : ['Retailer return policy not confirmed.']), ...(r.restockingFee === null ? ['Restocking fee unknown.'] : []), ...(r.shipping === null ? ['Return shipping unknown.'] : [])],
    };
    const ui = (
      <div className="space-y-4">
        <StatusBanner level={r.isNetCost ? 'red' : r.estimateOnly ? 'amber' : 'green'} title={headline}>
          {r.estimateOnly ? <p>Estimate only: {report.unverified.join(' ')}</p> : <p>Based on the policy you confirmed. Acceptance is still up to the retailer.</p>}
        </StatusBanner>
        <MetricGrid>
          <Metric tone={r.isNetCost ? 'bad' : 'primary'} big label={r.isNetCost ? 'Net cost of returning' : 'Net refund'} value={f.m(r.isNetCost ? value.neg() : value)} sub={r.net === null ? 'Before unknown deductions' : `${f.n(v.returnCount)} × ${f.m(v.price)} less fees`} />
          <Metric big label="Kept for repairs" value={`${f.n(r.retained)} ${plural(r.retained, 'package')}`} sub={r.retainedCoverage ? `${f.q(r.retainedCoverage)} of coverage` : 'Add coverage per package to see area'} />
        </MetricGrid>
        <DataTable caption="Refund breakdown" emphasizeLast rows={report.sections[0]!.rows} />
        {r.unaccounted.gt(0) && <Notice level="amber">{f.n(r.unaccounted)} unopened {plural(r.unaccounted, 'package')} neither returned nor kept — check your counts.</Notice>}
        <Notice>Keeping a few spare packages from the same batch helps with future repairs. Refund acceptance is never guaranteed.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  const sym = CURRENCIES[s.currency].symbol;
  return (
    <ToolShell toolId="MT-10" engineVersion={RETURNS_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Surplus on hand">
        <Row>
          <NumberField path="remaining" label="Unopened packages remaining" unit="pkgs" />
          <NumberField path="price" label="Price paid per package" unit={sym} />
        </Row>
        <NumberField path="coverage" label="Coverage per package" unit={f.a} optional />
      </FieldGroup>
      <FieldGroup title="2 · Return">
        <Row>
          <NumberField path="returnCount" label="Packages to return" unit="pkgs" hint="Eligible, unopened packages only." />
          <NumberField path="retained" label="Packages to keep" unit="pkgs" optional hint="Blank = keep all not returned." />
        </Row>
        <Row>
          <NumberField path="restockingPct" label="Restocking fee" unit="%" hint="Blank = unknown." />
          <NumberField path="shipping" label="Return shipping" unit={sym} hint="Blank = unknown; 0 if dropping off." />
        </Row>
        <Checkbox path="policyConfirmed" label="I’ve checked the retailer’s return policy" hint="Time limits, receipts, special-order exclusions." />
      </FieldGroup>
    </ToolShell>
  );
}
