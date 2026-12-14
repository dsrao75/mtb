import type { CostBreakdown } from '@/engines/common';
import { formatMoney, formatQty, type CurrencyCode } from '@/utils/money';
import type { Dec } from '@/utils/decimal';

export type ReportRow = [label: string, value: string];

/** One model drives the printed report, copied summary and CSV (UI-14, FR-07). */
export interface Report {
  headline: string;
  inputs: ReportRow[];
  sections: { title: string; rows: ReportRow[] }[];
  warnings: string[];
  unverified: string[];
}

export interface ReportMeta {
  toolName: string;
  toolId: string;
  engineVersion: string;
  url: string;
  assumptions: string[];
  projectName?: string;
}

export function costRows(cost: CostBreakdown, currency: CurrencyCode, opts: { quantity?: Dec; unitPrice?: Dec | null; taxRate?: Dec | null; label?: string } = {}): ReportRow[] {
  const m = (v: Dec | null) => formatMoney(v, currency);
  const rows: ReportRow[] = [];
  const qtyNote = opts.quantity && opts.unitPrice ? ` (${formatQty(opts.quantity)} × ${m(opts.unitPrice)})` : '';
  rows.push([`Material${qtyNote}`, cost.materialSubtotal === null ? 'Unknown — price not entered' : m(cost.materialSubtotal)]);
  if (!cost.discount.isZero()) rows.push(['Discount', `−${m(cost.discount)}`]);
  rows.push(['Delivery', cost.delivery === null ? 'Unknown — not entered' : m(cost.delivery)]);
  rows.push(['Other fees', cost.fees === null ? 'Unknown — not entered' : m(cost.fees)]);
  rows.push([`Tax${opts.taxRate ? ` (${formatQty(opts.taxRate)}%)` : ''}`, cost.tax === null ? 'Unknown' : m(cost.tax)]);
  rows.push([opts.label ?? 'Total', cost.total === null ? `Incomplete (known: ${m(cost.knownTotal)})` : m(cost.total)]);
  return rows;
}

export function reportToText(r: Report, meta: ReportMeta): string {
  const lines = [`MaterialToolbox — ${meta.toolName}`, r.headline, ''];
  lines.push('Inputs', ...r.inputs.map(([k, v]) => `  ${k}: ${v}`), '');
  for (const s of r.sections) lines.push(s.title, ...s.rows.map(([k, v]) => `  ${k}: ${v}`), '');
  if (r.warnings.length) lines.push('Warnings', ...r.warnings.map((w) => `  • ${w}`), '');
  if (r.unverified.length) lines.push('Not yet verified', ...r.unverified.map((w) => `  • ${w}`), '');
  lines.push(`Engine ${meta.toolId} v${meta.engineVersion} · ${new Date().toLocaleDateString()} · Estimates only; verify with your supplier.`);
  return lines.join('\n');
}

export function reportToCsvRows(r: Report, meta: ReportMeta): string[][] {
  const rows: string[][] = [['Section', 'Item', 'Value']];
  rows.push(['Report', 'Tool', meta.toolName], ['Report', 'Engine version', `${meta.toolId} v${meta.engineVersion}`], ['Report', 'Date', new Date().toISOString().slice(0, 10)]);
  if (meta.projectName) rows.push(['Report', 'Project', meta.projectName]);
  rows.push(['Report', 'Summary', r.headline]);
  for (const [k, v] of r.inputs) rows.push(['Inputs', k, v]);
  for (const s of r.sections) for (const [k, v] of s.rows) rows.push([s.title, k, v]);
  for (const w of r.warnings) rows.push(['Warnings', '', w]);
  for (const w of r.unverified) rows.push(['Not yet verified', '', w]);
  for (const a of meta.assumptions) rows.push(['Assumptions', '', a]);
  return rows;
}
