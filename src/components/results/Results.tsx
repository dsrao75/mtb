import type { ReactNode } from 'react';
import type { CostBreakdown, Issue } from '@/engines/common';
import type { Dec } from '@/utils/decimal';
import { formatMoney, formatQty, type CurrencyCode } from '@/utils/money';

export type Level = 'red' | 'amber' | 'green' | 'gray' | 'info';

const LEVEL: Record<Level, { box: string; icon: string; word: string }> = {
  red: { box: 'border-red-600 bg-red-50 text-red-900', icon: '✕', word: 'Problem' },
  amber: { box: 'border-amber-500 bg-amber-50 text-amber-900', icon: '!', word: 'Check' },
  green: { box: 'border-emerald-600 bg-emerald-50 text-emerald-900', icon: '✓', word: 'OK' },
  gray: { box: 'border-slate-300 bg-slate-50 text-slate-700', icon: '○', word: 'Not evaluated' },
  info: { box: 'border-navy-100 bg-navy-50 text-navy-900', icon: 'i', word: 'Note' },
};

/** Status uses icon + word + color, never color alone (FR-10). */
export function StatusBanner({ level, title, children }: { level: Level; title: string; children?: ReactNode }) {
  const l = LEVEL[level];
  return (
    <div className={`rounded-[12px] border-l-4 border ${l.box} p-4`} role="status">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-current text-xs font-bold">{l.icon}</span>
        <div className="min-w-0">
          <p className="font-semibold"><span className="sr-only">{l.word}: </span>{title}</p>
          {children && <div className="mt-1 text-sm">{children}</div>}
        </div>
      </div>
    </div>
  );
}

export function Notice({ level = 'info', children }: { level?: Level; children: ReactNode }) {
  const l = LEVEL[level];
  return (
    <div className={`flex items-start gap-2 rounded-[10px] border ${l.box} px-3 py-2 text-sm`}>
      <span aria-hidden="true" className="font-bold">{l.icon}</span>
      <div><span className="sr-only">{l.word}: </span>{children}</div>
    </div>
  );
}

/** Large figure tile — the numeric hierarchy is the heart of each result. */
export function Metric({ label, value, sub, tone = 'default', big = false }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'default' | 'primary' | 'bad' | 'good' | 'muted'; big?: boolean }) {
  const tones = {
    default: 'bg-white border-slate-200',
    primary: 'bg-navy-900 border-navy-900 text-white',
    bad: 'bg-red-50 border-red-300',
    good: 'bg-emerald-50 border-emerald-300',
    muted: 'bg-slate-50 border-slate-200',
  } as const;
  const isPrimary = tone === 'primary';
  return (
    <div className={`rounded-[12px] border p-4 ${tones[tone]}`}>
      <p className={`text-xs font-semibold uppercase tracking-[0.06em] ${isPrimary ? 'text-teal-100' : 'text-slate-600'}`}>{label}</p>
      <p className={`num mt-1 font-semibold tracking-tight ${big ? 'text-3xl sm:text-4xl' : 'text-2xl'} ${isPrimary ? 'text-white' : 'text-navy-900'}`}>{value}</p>
      {sub && <p className={`mt-1 text-sm ${isPrimary ? 'text-slate-200' : 'text-slate-600'}`}>{sub}</p>}
    </div>
  );
}

export const MetricGrid = ({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) => (
  <div className={`grid grid-cols-1 gap-3 ${cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>{children}</div>
);

export function DataTable({ caption, rows, emphasizeLast = false }: { caption: string; rows: [ReactNode, ReactNode][]; emphasizeLast?: boolean }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <caption className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">{caption}</caption>
        <tbody>
          {rows.map(([k, v], i) => {
            const last = emphasizeLast && i === rows.length - 1;
            return (
              <tr key={i} className={`border-b border-slate-100 last:border-0 ${last ? 'bg-navy-50 font-semibold text-navy-900' : ''}`}>
                <th scope="row" className="px-4 py-2.5 text-left font-normal text-slate-700">{k}</th>
                <td className="num px-4 py-2.5 text-right text-navy-900">{v}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const Unknown = ({ what = 'Not entered' }: { what?: string }) => (
  <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
    <span aria-hidden="true">?</span> Unknown<span className="sr-only">: {what}</span>
  </span>
);

/** FR-05: material, delivery, fees, tax and total shown separately; unknowns stay unknown. */
export function CostTable({ cost, currency, quantity, unitPrice, taxRate, caption = 'Cost breakdown', totalLabel = 'Total' }: {
  cost: CostBreakdown; currency: CurrencyCode; quantity?: Dec; unitPrice?: Dec | null; taxRate?: Dec | null; caption?: string; totalLabel?: string;
}) {
  const m = (v: Dec | null) => (v === null ? <Unknown /> : formatMoney(v, currency));
  const rows: [ReactNode, ReactNode][] = [
    [<>Material{quantity && unitPrice ? <span className="text-slate-500"> ({formatQty(quantity)} × {formatMoney(unitPrice, currency)})</span> : null}</>, m(cost.materialSubtotal)],
  ];
  if (!cost.discount.isZero()) rows.push(['Discount', `−${formatMoney(cost.discount, currency)}`]);
  rows.push(['Delivery', m(cost.delivery)], ['Other fees', m(cost.fees)]);
  rows.push([<>Tax{taxRate && !taxRate.isZero() ? <span className="text-slate-500"> ({formatQty(taxRate)}% of {cost.taxableBase === null ? 'unknown base' : formatMoney(cost.taxableBase, currency)})</span> : null}</>, m(cost.tax)]);
  rows.push([
    totalLabel,
    cost.total === null ? <span className="text-amber-900">Incomplete <span className="font-normal text-slate-600">· known {formatMoney(cost.knownTotal, currency)}</span></span> : formatMoney(cost.total, currency),
  ]);
  return <DataTable caption={caption} rows={rows} emphasizeLast />;
}

export function EmptyState({ missing, title = 'Enter your numbers to see results' }: { missing: string[]; title?: string }) {
  return (
    <div className="card blueprint-light flex flex-col items-start gap-2 p-6">
      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-slate-600"><span aria-hidden="true">○ </span>Not evaluated</span>
      <p className="text-lg font-semibold text-navy-900">{title}</p>
      {missing.length > 0 && (
        <p className="text-sm text-slate-600">Still needed: {missing.join(', ')}.</p>
      )}
      <p className="text-sm text-slate-600">Or use <strong>Fill example</strong> to see how it works.</p>
    </div>
  );
}

/** Keyboard-accessible error summary; each entry focuses its field (FR-10). */
export function ErrorSummary({ issues, idFor }: { issues: Issue[]; idFor: (path: string) => string }) {
  if (!issues.length) return null;
  return (
    <div className="rounded-[12px] border-2 border-red-600 bg-red-50 p-4" role="alert" aria-labelledby="error-summary-title">
      <p id="error-summary-title" className="font-semibold text-red-900"><span aria-hidden="true">✕ </span>Fix {issues.length === 1 ? 'this' : `these ${issues.length}`} to see results</p>
      <ul className="mt-2 space-y-1 text-sm">
        {issues.map((i, n) => (
          <li key={n}>
            <a
              href={`#${idFor(i.path)}`}
              className="text-red-800 underline underline-offset-2 hover:text-red-950"
              onClick={(e) => {
                const el = document.getElementById(idFor(i.path));
                if (el) { e.preventDefault(); el.focus(); el.scrollIntoView({ block: 'center' }); }
              }}
            >
              {i.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Quantity diagram: needed (net + allowance) vs buying (purchased), with shortage
 * hatched and every segment named in text — not color-only.
 */
export function QuantityBar({ net, planned, purchased, unit }: { net: Dec; planned: Dec; purchased: Dec; unit: string }) {
  const scale = Math.max(planned.toNumber(), purchased.toNumber(), 1e-9);
  const x = (v: Dec) => Math.max(0, Math.min(1000, (v.toNumber() / scale) * 1000));
  const shortage = purchased.lt(planned);
  const q = (v: Dec) => `${formatQty(v)} ${unit}`;
  return (
    <figure className="card p-4">
      <figcaption className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">Requirement vs purchase</figcaption>
      <svg viewBox="0 0 1000 64" preserveAspectRatio="none" className="h-16 w-full" role="img" aria-label={`Needed ${q(planned)} (net ${q(net)} plus allowance). Buying ${q(purchased)}. ${shortage ? `Short by ${q(planned.minus(purchased))}` : `Surplus ${q(purchased.minus(planned))}`}.`}>
        <defs>
          <pattern id="hatch-allow" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" fill="#ccfbf1" /><line x1="0" y1="0" x2="0" y2="10" stroke="#0f766e" strokeWidth="3" />
          </pattern>
          <pattern id="hatch-short" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="8" height="8" fill="#fee2e2" /><line x1="0" y1="0" x2="0" y2="8" stroke="#dc2626" strokeWidth="3" />
          </pattern>
        </defs>
        <rect x="0" y="4" width="1000" height="24" fill="#f1f5f9" />
        <rect x="0" y="4" width={x(net)} height="24" fill="#142b3a" />
        <rect x={x(net)} y="4" width={Math.max(0, x(planned) - x(net))} height="24" fill="url(#hatch-allow)" />
        <rect x="0" y="36" width="1000" height="24" fill="#f1f5f9" />
        <rect x="0" y="36" width={x(purchased)} height="24" fill="#0d9488" />
        {shortage && <rect x={x(purchased)} y="36" width={x(planned) - x(purchased)} height="24" fill="url(#hatch-short)" />}
      </svg>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div><dt className="flex items-center gap-1.5 text-slate-600"><span aria-hidden="true" className="inline-block h-3 w-3 bg-navy-900" />Net</dt><dd className="num font-semibold text-navy-900">{q(net)}</dd></div>
        <div><dt className="flex items-center gap-1.5 text-slate-600"><span aria-hidden="true" className="inline-block h-3 w-3 border border-teal-700 bg-teal-100" />Allowance</dt><dd className="num font-semibold text-navy-900">{q(planned.minus(net))}</dd></div>
        <div><dt className="flex items-center gap-1.5 text-slate-600"><span aria-hidden="true" className="inline-block h-3 w-3 bg-teal-600" />Buying</dt><dd className="num font-semibold text-navy-900">{q(purchased)}</dd></div>
        <div>
          <dt className="flex items-center gap-1.5 text-slate-600"><span aria-hidden="true" className={`inline-block h-3 w-3 ${shortage ? 'border border-red-600 bg-red-100' : 'bg-slate-200'}`} />{shortage ? 'Shortage' : 'Surplus'}</dt>
          <dd className={`num font-semibold ${shortage ? 'text-red-800' : 'text-navy-900'}`}>{q(shortage ? planned.minus(purchased) : purchased.minus(planned))}</dd>
        </div>
      </dl>
    </figure>
  );
}

/**
 * Side-by-side comparison. On narrow screens this is the one explicitly labelled
 * horizontally scrollable region (V1.2 §11).
 */
export function CompareTable({ caption, columns, rows, highlight }: {
  caption: string;
  columns: ReactNode[];
  rows: { label: ReactNode; cells: ReactNode[]; strong?: boolean }[];
  /** Column indexes to mark (e.g. winners); marked with text, not only color. */
  highlight?: number[];
}) {
  return (
    <div className="card overflow-hidden">
      <div role="region" aria-label={`${caption} (scrolls horizontally)`} tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <caption className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">
            {caption}<span className="ml-2 font-normal normal-case tracking-normal text-slate-500 sm:hidden">· scroll sideways →</span>
          </caption>
          <thead>
            <tr className="border-b border-slate-200">
              <th scope="col" className="px-4 py-2.5 text-left font-medium text-slate-500"><span className="sr-only">Measure</span></th>
              {columns.map((c, i) => (
                <th key={i} scope="col" className={`px-4 py-2.5 text-right font-semibold ${highlight?.includes(i) ? 'bg-teal-50 text-teal-800' : 'text-navy-900'}`}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri} className={`border-b border-slate-100 last:border-0 ${r.strong ? 'bg-navy-50 font-semibold' : ''}`}>
                <th scope="row" className="px-4 py-2.5 text-left font-normal text-slate-700">{r.label}</th>
                {r.cells.map((c, ci) => (
                  <td key={ci} className={`num px-4 py-2.5 text-right text-navy-900 ${highlight?.includes(ci) ? 'bg-teal-50/60' : ''}`}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export const Pill = ({ children, tone = 'teal' }: { children: ReactNode; tone?: 'teal' | 'amber' | 'slate' | 'red' }) => {
  const t = { teal: 'bg-teal-100 text-teal-800', amber: 'bg-amber-100 text-amber-900', slate: 'bg-slate-100 text-slate-700', red: 'bg-red-100 text-red-800' }[tone];
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
};
