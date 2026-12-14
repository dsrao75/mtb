import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { fmt, plural } from './fmt';
import { AreaInputs } from '@/components/forms/AreaInputs';
import { CostFields } from '@/components/forms/CostFields';
import { Advanced, Checkbox, FieldGroup, NumberField, Row } from '@/components/forms/Fields';
import { CompareTable, CostTable, Metric, MetricGrid, Notice, QuantityBar, StatusBanner } from '@/components/results/Results';
import { costRows, type Report } from '@/components/results/report';
import { currency, num, optNum, parseForm } from '@/schemas/fields';
import { AREA_UNIT_PATHS, areaSchema, combine, costShape, emptyCost, newRoom, taxable, type AreaState, type CostState } from '@/schemas/shared';
import { computeNetArea } from '@/engines/quantity/area';
import { calculatePurchaseCheck, PURCHASE_CHECK_ENGINE_VERSION } from '@/engines/verification/purchaseCheck';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';
import type { Issue } from '@/engines/common';

type State = AreaState & CostState & {
  allowance: string; coverage: string; intendedCount: string; price: string; revisedDelivery: string; budget: string;
  confirmCompat: boolean; confirmCoverage: boolean; confirmRevisedDelivery: boolean; currency: CurrencyCode;
};

const initial = (): State => ({
  areaMode: 'total', totalArea: '', rooms: [newRoom()], unit: 'ft',
  allowance: '10', coverage: '', intendedCount: '', price: '', revisedDelivery: '', budget: '',
  ...emptyCost(), confirmCompat: false, confirmCoverage: false, confirmRevisedDelivery: false, currency: 'USD',
});

const example = (): State => ({
  ...initial(), totalArea: '275', allowance: '10', coverage: '23', intendedCount: '13', price: '52',
  delivery: '75', fees: '0', taxRate: '0', confirmCompat: true, confirmCoverage: true,
});

const schema = z.object({
  allowance: num({ label: 'Allowance', kind: 'percent' }),
  coverage: num({ label: 'Coverage per package', positive: true }),
  intendedCount: num({ label: 'Packages you plan to buy', kind: 'count' }),
  price: optNum({ label: 'Price per package', kind: 'money' }),
  revisedDelivery: optNum({ label: 'Delivery for revised order', kind: 'money' }),
  budget: optNum({ label: 'Budget', kind: 'money' }),
  ...costShape, taxable, currency,
  confirmCompat: z.boolean(), confirmCoverage: z.boolean(), confirmRevisedDelivery: z.boolean(),
});

export const ASSUMPTIONS = [
  'Planned requirement R = net area × (1 + allowance). Allowance is your choice, not measured waste.',
  'Packages needed Q = R ÷ coverage per package, rounded up to a whole package. Exact fits are not rounded up.',
  'Coverage per package is taken as entered; confirm it on the manufacturer label.',
  'Revised delivery is assumed unchanged unless you enter it, and is flagged until confirmed.',
  'Unknown costs are never treated as zero. Money is rounded to cents per line; tax is rounded once on the taxable base.',
  'The check covers quantity and known costs only — not layout, installation readiness or code compliance.',
];

export default function PurchaseCheck() {
  const form = useToolForm<State>({ toolId: 'MT-01', initial, example, unitPaths: AREA_UNIT_PATHS });
  const s = form.state;
  const f = fmt(s.unit, s.currency);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(areaSchema, s), parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [area, v] = parsed.data;
    const net = computeNetArea(area);
    if (!net.ok) return { issues: net.errors, result: null };
    const out = calculatePurchaseCheck({
      net: net.value.net, allowancePct: v.allowance, coverage: v.coverage, intendedCount: v.intendedCount,
      price: v.price, delivery: v.delivery, revisedDelivery: v.revisedDelivery, fees: v.fees, taxRatePct: v.taxRate,
      taxable: v.taxable, budget: v.budget, currency: v.currency,
      confirmations: { compatibility: v.confirmCompat, coverageFromLabel: v.confirmCoverage, revisedDelivery: v.confirmRevisedDelivery },
    });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v } = result;
    const short = r.intended.shortage.gt(0);
    const report: Report = {
      headline: `${r.status.headline}: need ${f.n(r.requiredCount)} packages; intended ${f.n(r.intended.count)}.`,
      inputs: [
        ['Net area', f.q(r.net)], ['Allowance', f.pct(v.allowance)], ['Coverage per package', f.q(r.coverage)],
        ['Intended packages', f.n(r.intended.count)], ['Price per package', f.m(v.price)],
      ],
      sections: [
        { title: 'Quantity', rows: [
          ['Planned requirement', f.q(r.planned)], ['Packages needed', f.n(r.requiredCount)],
          ['Intended coverage', f.q(r.intended.purchased)], ['Shortage (intended)', f.q(r.intended.shortage)],
          ['Additional packages', f.n(r.additionalCount)], ['Revised surplus', f.q(r.revised.surplus)],
        ] },
        { title: 'Intended order cost', rows: costRows(r.intended.cost, v.currency, { quantity: r.intended.count, unitPrice: v.price, taxRate: v.taxRate }) },
        ...(r.revised.changed ? [{ title: `Revised order cost${r.revised.deliveryAssumed ? ' (delivery assumed unchanged)' : ''}`, rows: costRows(r.revised.cost, v.currency, { quantity: r.revised.count, unitPrice: v.price, taxRate: v.taxRate }) }] : []),
      ],
      warnings: r.status.level === 'red' ? r.status.reasons.filter((x) => !x.startsWith('Unknown') && !x.includes('not confirmed')) : [],
      unverified: r.status.reasons.filter((x) => x.startsWith('Unknown') || x.includes('not confirmed') || x.startsWith('Budget cannot')),
    };
    const announcement = `${r.status.headline}. Need ${f.n(r.requiredCount)} packages, intended ${f.n(r.intended.count)}. ${r.revised.cost.total ? `Revised total ${f.m(r.revised.cost.total)}.` : 'Total incomplete.'}`;
    const ui = (
      <div className="space-y-4">
        <StatusBanner level={r.status.level} title={r.status.headline}>
          {r.status.reasons.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-4">{r.status.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          ) : (
            <p>Quantity and all entered costs check out. This does not confirm installation readiness.</p>
          )}
        </StatusBanner>
        <MetricGrid>
          <Metric tone={short ? 'bad' : 'good'} label={short ? 'Shortage' : 'Surplus over plan'} value={f.q(short ? r.intended.shortage : r.intended.surplus)} sub={short ? `Intended ${f.q(r.intended.purchased)} vs planned ${f.q(r.planned)}` : `Buying ${f.q(r.intended.purchased)}`} big />
          <Metric tone="primary" label="Packages needed" value={f.n(r.requiredCount)} sub={short ? `Add ${f.n(r.additionalCount)} ${plural(r.additionalCount, 'package')} to your ${f.n(r.intended.count)}` : `You plan ${f.n(r.intended.count)}`} big />
        </MetricGrid>
        <QuantityBar net={r.net} planned={r.planned} purchased={r.intended.purchased} unit={f.a} />
        <CompareTable
          caption={r.revised.changed ? 'Intended vs revised order' : 'Your order'}
          columns={r.revised.changed ? ['Intended', <>Revised{r.revised.deliveryAssumed && '*'}</>] : ['Intended']}
          highlight={r.revised.changed ? [1] : undefined}
          rows={[
            { label: 'Packages', cells: [f.n(r.intended.count), ...(r.revised.changed ? [f.n(r.revised.count)] : [])] },
            { label: 'Purchased coverage', cells: [f.q(r.intended.purchased), ...(r.revised.changed ? [f.q(r.revised.purchased)] : [])] },
            { label: 'Shortage vs plan', cells: [f.q(r.intended.shortage), ...(r.revised.changed ? [f.q(r.revised.shortage)] : [])] },
            { label: 'Surplus over plan', cells: [f.q(r.intended.surplus), ...(r.revised.changed ? [f.q(r.revised.surplus)] : [])] },
            { label: 'Total cost', strong: true, cells: [r.intended.cost.total ? f.m(r.intended.cost.total) : 'Incomplete', ...(r.revised.changed ? [r.revised.cost.total ? `${f.m(r.revised.cost.total)}${r.revised.deliveryAssumed ? '*' : ''}` : 'Incomplete'] : [])] },
            { label: <>Effective cost per {f.a} of net</>, cells: [f.per(r.intended.effectiveCost), ...(r.revised.changed ? [f.per(r.revised.effectiveCost)] : [])] },
            ...(r.budget ? [{ label: 'Budget remaining', cells: [r.budget.intendedRemaining ? f.m(r.budget.intendedRemaining) : 'Unknown', ...(r.revised.changed ? [r.budget.revisedRemaining ? f.m(r.budget.revisedRemaining) : 'Unknown'] : [])] }] : []),
          ]}
        />
        {r.revised.deliveryAssumed && <Notice level="amber">* Revised total assumes delivery stays {f.m(v.delivery)}. Verify delivery with your supplier for the larger order.</Notice>}
        <CostTable caption={r.revised.changed ? 'Revised order cost' : 'Order cost'} cost={r.revised.cost} currency={v.currency} quantity={r.revised.count} unitPrice={v.price} taxRate={v.taxRate} />
        <Notice>Effective cost is the total divided by your net area ({f.q(r.net)}). This check covers quantity and known costs only — not installation readiness.</Notice>
      </div>
    );
    return { ui, report, announcement };
  })();

  const sym = CURRENCIES[s.currency].symbol;
  const needsRevised = !!result?.r.revised.changed;

  return (
    <ToolShell toolId="MT-01" engineVersion={PURCHASE_CHECK_ENGINE_VERSION} form={form} issues={issues} unitSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · What the job needs">
        <AreaInputs />
        <NumberField path="allowance" label="Allowance" unit="%" hint="Extra planned for cuts and breakage. Typical 5–15%; check the manufacturer." />
      </FieldGroup>
      <FieldGroup title="2 · What you plan to buy">
        <Row>
          <NumberField path="coverage" label="Coverage per package" unit={`${f.a}`} hint="From the box label." />
          <NumberField path="intendedCount" label="Packages you plan to buy" unit="pkgs" />
        </Row>
        <Row>
          <NumberField path="price" label="Price per package" unit={sym} optional hint="Leave blank to check quantity only." />
          <NumberField path="budget" label="Budget" unit={sym} optional />
        </Row>
      </FieldGroup>
      <CostFields currency={s.currency} />
      <Advanced title="Confirmations" summary={`${[s.confirmCompat, s.confirmCoverage].filter(Boolean).length} of 2 checked`} defaultOpen>
        <Checkbox path="confirmCompat" label="Same product, color, batch and specification throughout" hint="Mixed batches can differ visibly." />
        <Checkbox path="confirmCoverage" label="Coverage per package checked on the manufacturer label" />
        {needsRevised && (
          <>
            <NumberField path="revisedDelivery" label="Delivery for the revised order" unit={sym} optional hint="Blank = assume unchanged (flagged)." />
            <Checkbox path="confirmRevisedDelivery" label="Delivery for the revised quantity confirmed with the supplier" />
          </>
        )}
      </Advanced>
    </ToolShell>
  );
}
