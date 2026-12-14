import type { ReactNode } from 'react';
import type { Dec } from '@/utils/decimal';
import { formatQty } from '@/utils/money';
import { Metric, MetricGrid, Notice, QuantityBar } from './Results';
import type { Report, ReportRow } from './report';

/**
 * Shared result template for quantity tools (Lean V1.3 "standard calculator"):
 * whole packages to buy, planned quantity, purchased quantity, surplus, optional
 * known cost, then assumptions and limitations. Values arrive in display units.
 */
export interface PackageViewOpts {
  /** Material noun used in the headline: "paint", "drywall". */
  material: string;
  /** Package nouns, singular and plural: ["sheet", "sheets"]. */
  pkg: [string, string];
  /** Appended to the headline, e.g. "(1 gal each)". */
  each?: string;
  /** Whole packages; null for bulk orders with no increment. */
  packages: Dec | null;
  /** Unit of net/planned/purchased/surplus, e.g. "gal", "ft²". */
  unit: string;
  net: Dec;
  planned: Dec;
  purchased: Dec;
  surplus: Dec;
  cost: Dec | null;
  /** "Price per sheet" style label for the cost hint. */
  priceLabel: string;
  money: (v: Dec | null) => string;
  inputs: ReportRow[];
  details?: ReportRow[];
  metrics?: { label: string; value: string; sub?: string }[];
  warnings?: string[];
  unverified?: string[];
  limitation: string;
  extra?: ReactNode;
}

const q = (v: Dec, unit: string) => `${formatQty(v)} ${unit}`;

export function packageView(o: PackageViewOpts): { ui: ReactNode; report: Report; announcement: string } {
  const n = o.packages;
  const word = n && n.eq(1) ? o.pkg[0] : o.pkg[1];
  const headline = n === null
    ? `Order ${q(o.planned, o.unit)} of ${o.material}${o.cost ? ` — ${o.money(o.cost)}` : ''}`
    : `Buy ${formatQty(n)} ${word} of ${o.material}${o.each ? ` ${o.each}` : ''}${o.cost ? ` — ${o.money(o.cost)}` : ''}`;
  const report: Report = {
    headline,
    inputs: o.inputs,
    sections: [{
      title: 'Quantity',
      rows: [
        ['Net requirement', q(o.net, o.unit)],
        ['Planned (with allowance)', q(o.planned, o.unit)],
        ...(n === null ? [] : [[`${o.pkg[1].charAt(0).toUpperCase()}${o.pkg[1].slice(1)} to buy`, formatQty(n)] as ReportRow]),
        ['Purchased quantity', q(o.purchased, o.unit)],
        ['Surplus', q(o.surplus, o.unit)],
        ...(o.details ?? []),
        ['Material cost', o.cost ? o.money(o.cost) : 'Unknown — price not entered'],
      ],
    }],
    warnings: o.warnings ?? [],
    unverified: o.unverified ?? [],
  };
  const ui = (
    <div className="space-y-4">
      <MetricGrid>
        {n === null
          ? <Metric tone="primary" big label="Amount to order" value={q(o.planned, o.unit)} sub="Planned, including allowance" />
          : <Metric tone="primary" big label={`${o.pkg[1].charAt(0).toUpperCase()}${o.pkg[1].slice(1)} to buy`} value={formatQty(n)} sub={`covers ${q(o.purchased, o.unit)}`} />}
        <Metric big label="Material cost" value={o.cost ? o.money(o.cost) : '—'} sub={o.cost ? 'Before delivery and tax' : `Add a ${o.priceLabel.toLowerCase()} to see it`} />
      </MetricGrid>
      <MetricGrid cols={3}>
        <Metric tone="muted" label="Planned" value={q(o.planned, o.unit)} sub={`net ${q(o.net, o.unit)} + allowance`} />
        <Metric tone="muted" label="Surplus" value={q(o.surplus, o.unit)} />
        {(o.metrics ?? []).map((m) => <Metric key={m.label} tone="muted" label={m.label} value={m.value} sub={m.sub} />)}
      </MetricGrid>
      {n !== null && <QuantityBar net={o.net} planned={o.planned} purchased={o.purchased} unit={o.unit} />}
      {o.extra}
      {(o.warnings ?? []).map((w) => <Notice key={w} level="amber">{w}</Notice>)}
      <Notice>{o.limitation}</Notice>
    </div>
  );
  return { ui, report, announcement: headline };
}
