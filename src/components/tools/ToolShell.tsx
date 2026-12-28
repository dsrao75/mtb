import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Issue } from '@/engines/common';
import { toolById, type ToolId } from '@/config/tools';
import { FormProvider, fieldId, type FormApi } from '@/components/forms/FormContext';
import { EmptyState, ErrorSummary, Notice } from '@/components/results/Results';
import { type Report, type ReportMeta, reportToCsvRows, reportToText } from '@/components/results/report';
import { toCsv } from '@/utils/csv';
import { CURRENCIES, CURRENCY_CODES, type CurrencyCode } from '@/utils/money';
import { writePrefs } from '@/storage/prefs';
import { makeProjectFile, parseProjectFile, ImportError, SCHEMA_VERSION } from '@/storage/types';
import { track } from '@/utils/analytics';
import { missingLabels, type ToolForm, type UnitSystem } from './useToolForm';
import { SavePanel } from './SavePanel';
import type { MeasureSystem } from '@/utils/measures';

interface Props<S extends object> {
  toolId: ToolId;
  engineVersion: string;
  form: ToolForm<S>;
  issues: Issue[];
  /** Show the ft/m/yd unit-system switch (converts values, FR-02). */
  unitSystem?: boolean;
  /** Show the imperial/metric switch (converts values) for tools that mix measure kinds. */
  measureSystem?: boolean;
  /** Show the currency label select. */
  currency?: boolean;
  controls?: ReactNode;
  children: ReactNode;
  result: ReactNode | null;
  report: Report | null;
  announcement: string;
  assumptions: string[];
}

const UNIT_OPTIONS: { value: UnitSystem; label: string }[] = [
  { value: 'ft', label: 'Feet · ft²' },
  { value: 'm', label: 'Metres · m²' },
  { value: 'yd', label: 'Yards · yd²' },
];

const SYSTEM_LABEL: Record<MeasureSystem, string> = { imperial: 'Imperial · ft, in, lb', metric: 'Metric · m, cm, kg' };

export function ToolShell<S extends object>(p: Props<S>) {
  const { form } = p;
  const meta = toolById(p.toolId);
  const visible = form.visibleIssues(p.issues);
  const errorMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of visible) if (!m.has(i.path)) m.set(i.path, i.message);
    return m;
  }, [visible]);

  const api: FormApi = {
    toolId: p.toolId,
    state: form.state,
    set: form.set,
    touch: form.touch,
    errorFor: (path) => errorMap.get(path),
  };
  const idFor = (path: string) => fieldId(p.toolId, path);

  // Debounced live announcement (V1.2 §11): results update instantly, speech waits.
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSpoken(p.announcement), 700);
    return () => clearTimeout(t);
  }, [p.announcement]);

  const lastTracked = useRef('');
  useEffect(() => {
    if (p.result && p.announcement && lastTracked.current !== p.announcement) {
      lastTracked.current = p.announcement;
      track('calculation_completed', { toolId: p.toolId });
    }
  }, [p.result, p.announcement, p.toolId]);
  useEffect(() => { track('tool_viewed', { toolId: p.toolId }); }, [p.toolId]);

  const reportMeta: ReportMeta = {
    toolName: meta.name, toolId: meta.id, engineVersion: p.engineVersion,
    url: `https://materialtoolbox.com/tools/${meta.slug}/`, assumptions: p.assumptions,
    projectName: form.loadedFrom?.projectName,
  };

  const [actionMsg, setActionMsg] = useState<{ level: 'green' | 'red'; text: string } | null>(null);
  const [showSave, setShowSave] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const flash = (level: 'green' | 'red', text: string) => { setActionMsg({ level, text }); setTimeout(() => setActionMsg(null), 5000); };

  const download = (name: string, type: string, body: string) => {
    const url = URL.createObjectURL(new Blob([body], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const stamp = () => new Date().toISOString().slice(0, 10);

  const onCopy = async () => {
    if (!p.report) return;
    try { await navigator.clipboard.writeText(reportToText(p.report, reportMeta)); flash('green', 'Summary copied to clipboard.'); }
    catch { flash('red', 'Copy failed — your browser blocked clipboard access.'); }
    track('export_clicked', { toolId: p.toolId, format: 'copy' });
  };
  const onCsv = () => {
    if (!p.report) return;
    download(`materialtoolbox-${meta.slug}-${stamp()}.csv`, 'text/csv;charset=utf-8', '\uFEFF' + toCsv(reportToCsvRows(p.report, reportMeta)));
    track('export_clicked', { toolId: p.toolId, format: 'csv' });
  };
  const onPrint = () => { track('export_clicked', { toolId: p.toolId, format: 'print' }); window.print(); };
  const onExportFile = () => {
    const now = new Date().toISOString();
    const file = makeProjectFile([{
      id: `p_${Date.now().toString(36)}`, schemaVersion: SCHEMA_VERSION, name: `${meta.name} ${stamp()}`, createdAt: now, updatedAt: now,
      scenarios: [{ id: `s_${Date.now().toString(36)}`, toolId: p.toolId, name: meta.name, inputs: form.state as Record<string, never>, assumptions: p.assumptions, engineVersion: p.engineVersion, savedAt: now }],
    }]);
    download(`materialtoolbox-${meta.slug}-${stamp()}.json`, 'application/json', JSON.stringify(file, null, 2));
    track('export_clicked', { toolId: p.toolId, format: 'json' });
  };
  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const file = parseProjectFile(await f.text());
      const sc = file.projects.flatMap((pr) => pr.scenarios).find((s) => s.toolId === p.toolId);
      if (!sc) throw new ImportError(`The file has no ${meta.name} scenario.`);
      form.loadInputs(sc.inputs);
      flash('green', `Loaded "${sc.name}". Results were recalculated from the inputs.`);
    } catch (e) {
      flash('red', e instanceof ImportError ? e.message : 'The file could not be read.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const hasVisibleErrors = visible.length > 0;
  const st = form.state as { currency?: CurrencyCode; unit?: string; system?: MeasureSystem; lenUnit?: string };
  const currency = st.currency;
  const settings = [
    p.unitSystem && UNIT_OPTIONS.find((o) => o.value === st.unit)?.label,
    p.measureSystem && SYSTEM_LABEL[st.system ?? 'imperial'],
    p.controls && st.lenUnit && `Lengths in ${st.lenUnit}`,
    p.currency && currency && `${currency} (${CURRENCIES[currency].symbol})`,
  ].filter(Boolean).join('  ·  ');

  // Phones stack the results under the form, so offer the answer while it is off screen.
  const resultsRef = useRef<HTMLElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  const [resultsSeen, setResultsSeen] = useState(true);
  useEffect(() => {
    const el = resultsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    // Counts as seen once the first result card is on screen, not just the heading.
    const io = new IntersectionObserver(([e]) => setResultsSeen(!!e?.isIntersecting), { rootMargin: '-64px 0px -160px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const goToResults = () => {
    const h = document.getElementById('results-heading');
    h?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const onSubmit = () => {
    form.setRevealAll(true);
    const first = p.issues[0];
    if (first) {
      const field = document.getElementById(idFor(first.path));
      if (field) { field.focus({ preventScroll: true }); field.scrollIntoView({ block: 'center' }); } else goToResults();
    } else if (window.matchMedia('(max-width: 1023px)').matches) goToResults();
  };

  return (
    <FormProvider value={api}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)] lg:gap-8">
        {/* ------------------------------ Inputs ------------------------------ */}
        <form className="no-print card self-start p-4 sm:p-6" noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }} aria-labelledby="inputs-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="inputs-heading" className="text-lg font-semibold">Your numbers</h2>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={form.fillExample}>Fill example</button>
              <button type="button" className="btn btn-ghost btn-sm" ref={resetRef} onClick={form.reset}>Reset</button>
            </div>
          </div>
          <div aria-live="polite">
            {form.undo && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-[10px] bg-navy-50 py-1 pl-3 pr-1 text-sm text-navy-900">
                <span>{form.undo === 'reset' ? 'Your numbers were cleared.' : 'The example replaced your numbers.'}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { form.undoLast(); resetRef.current?.focus(); }}>Undo</button>
              </div>
            )}
          </div>

          {form.loadedFrom && <div className="mb-4"><Notice>Linked to project <strong>{form.loadedFrom.projectName}</strong>. Results are always recalculated from the inputs.</Notice></div>}
          {form.loadError && <div className="mb-4"><Notice level="amber">{form.loadError}</Notice></div>}

          {(p.unitSystem || p.measureSystem || p.currency || p.controls) && (
            <details className="group mb-5 rounded-[10px] bg-slate-50">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm text-slate-700 [&::-webkit-details-marker]:hidden">
                <span>{settings}</span>
                <span className="shrink-0 font-semibold text-teal-700">Change<span className="sr-only"> units or currency</span> <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-180">▾</span></span>
              </summary>
              <div className="grid gap-4 px-3 pb-3 pt-1 sm:grid-cols-2">
              {p.unitSystem && (
                <div>
                  <label htmlFor={idFor('unit')} className="mb-1 block text-sm font-medium text-navy-900">Units</label>
                  <select id={idFor('unit')} className="field-input" value={String((form.state as { unit?: string }).unit)} onChange={(e) => form.changeUnit(e.target.value as UnitSystem)} aria-describedby={`${idFor('unit')}-hint`}>
                    {UNIT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <p id={`${idFor('unit')}-hint`} className="mt-1 text-xs text-slate-600">Switching converts your values.</p>
                </div>
              )}
              {p.measureSystem && (
                <div>
                  <label htmlFor={idFor('system')} className="mb-1 block text-sm font-medium text-navy-900">Units</label>
                  <select id={idFor('system')} className="field-input" value={String((form.state as { system?: string }).system)} onChange={(e) => form.changeSystem(e.target.value as MeasureSystem)} aria-describedby={`${idFor('system')}-hint`}>
                    <option value="imperial">Imperial · ft, in, lb</option>
                    <option value="metric">Metric · m, cm, kg</option>
                  </select>
                  <p id={`${idFor('system')}-hint`} className="mt-1 text-xs text-slate-600">Switching converts your values.</p>
                </div>
              )}
              {p.currency && currency && (
                <div>
                  <label htmlFor={idFor('currency')} className="mb-1 block text-sm font-medium text-navy-900">Currency label</label>
                  <select id={idFor('currency')} className="field-input" value={currency} onChange={(e) => { form.set('currency', e.target.value); writePrefs({ currency: e.target.value as CurrencyCode }); }} aria-describedby={`${idFor('currency')}-hint`}>
                    {CURRENCY_CODES.map((c) => <option key={c} value={c}>{c} ({CURRENCIES[c].symbol})</option>)}
                  </select>
                  <p id={`${idFor('currency')}-hint`} className="mt-1 text-xs text-slate-600">Label only — amounts are not converted.</p>
                </div>
              )}
              {p.controls}
              </div>
            </details>
          )}

          <div className="space-y-6">{p.children}</div>
          <button type="submit" className="btn btn-primary mt-6 w-full lg:hidden">Show results</button>
        </form>

        {/* ------------------------------ Results ----------------------------- */}
        <section ref={resultsRef} aria-labelledby="results-heading" className="no-print scroll-mt-20 space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="flex items-baseline justify-between">
            <h2 id="results-heading" tabIndex={-1} className="text-lg font-semibold outline-none">Results</h2>
            <span className="text-xs text-slate-500">Calculated in your browser</span>
          </div>
          {hasVisibleErrors && <ErrorSummary issues={visible} idFor={idFor} />}
          {!hasVisibleErrors && (p.result ?? <EmptyState missing={missingLabels(p.issues)} />)}

          {p.report && !hasVisibleErrors && (
            <div className="card p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">Save &amp; share</h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={onCopy}>Copy summary</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onPrint}>Print / Save PDF</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onCsv}>Download CSV</button>
                <button type="button" className="btn btn-accent btn-sm" aria-expanded={showSave} onClick={() => setShowSave((v) => !v)}>Save to my projects</button>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <button type="button" className="text-teal-700 underline underline-offset-2" onClick={onExportFile}>Export project file</button>
                <button type="button" className="text-teal-700 underline underline-offset-2" onClick={() => fileRef.current?.click()}>Import project file</button>
                <a className="text-teal-700 underline underline-offset-2" href="/projects/">My projects</a>
              </div>
              {showSave && <SavePanel toolId={p.toolId} engineVersion={p.engineVersion} inputs={form.state} assumptions={p.assumptions} onSaved={(lf) => { form.setLoadedFrom(lf); setShowSave(false); flash('green', `Saved to "${lf.projectName}" in this browser.`); }} onCancel={() => setShowSave(false)} />}
            </div>
          )}
          {!p.report && (
            <p className="text-sm text-slate-600">
              Have a project file? <button type="button" className="text-teal-700 underline underline-offset-2" onClick={() => fileRef.current?.click()}>Import it</button>.
            </p>
          )}
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onImport(e.target.files?.[0])} />
          <div aria-live="polite">{actionMsg && <Notice level={actionMsg.level}>{actionMsg.text}</Notice>}</div>
        </section>
      </div>

      {p.result && p.announcement && !hasVisibleErrors && !resultsSeen && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-navy-700 bg-navy-900 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-white lg:hidden" data-answer-bar>
          <p className="line-clamp-2 text-sm font-semibold">{p.announcement}</p>
          <button type="button" className="btn btn-ghost btn-sm min-h-[44px] shrink-0" onClick={goToResults}>See details</button>
        </div>
      )}
      <div className="sr-only" aria-live="polite" aria-atomic="true">{spoken}</div>
      {p.report && <PrintReport report={p.report} meta={reportMeta} />}
    </FormProvider>
  );
}

/** Printable purchase report (UI-14): project, date, engine version, inputs, results, warnings. */
function PrintReport({ report, meta }: { report: Report; meta: ReportMeta }) {
  const Table = ({ title, rows }: { title: string; rows: [string, string][] }) => (
    <table className="mb-4 w-full border-collapse text-[10.5pt]">
      <caption className="mb-1 text-left text-[9pt] font-bold uppercase tracking-wider text-slate-600">{title}</caption>
      <tbody>{rows.map(([k, v], i) => (
        <tr key={i} className="border-b border-slate-200"><th scope="row" className="py-1 pr-4 text-left font-normal">{k}</th><td className="py-1 text-right font-semibold">{v}</td></tr>
      ))}</tbody>
    </table>
  );
  return (
    <div className="print-only">
      <div className="mb-4 flex items-end justify-between border-b-2 border-navy-900 pb-2">
        <div>
          <p className="text-[9pt] font-bold uppercase tracking-widest text-teal-700">MaterialToolbox · Purchase summary</p>
          <h1 className="text-[18pt] font-bold">{meta.toolName}</h1>
        </div>
        <div className="text-right text-[9pt] text-slate-600">
          {meta.projectName && <p>Project: {meta.projectName}</p>}
          <p>Date: {new Date().toLocaleDateString()}</p>
          <p>Engine: {meta.toolId} v{meta.engineVersion}</p>
        </div>
      </div>
      <p className="mb-4 text-[12pt] font-semibold">{report.headline}</p>
      <Table title="Inputs" rows={report.inputs} />
      {report.sections.map((s) => <Table key={s.title} title={s.title} rows={s.rows} />)}
      {report.warnings.length > 0 && (<><p className="text-[9pt] font-bold uppercase tracking-wider">Warnings</p><ul className="mb-3 list-disc pl-5">{report.warnings.map((w) => <li key={w}>{w}</li>)}</ul></>)}
      {report.unverified.length > 0 && (<><p className="text-[9pt] font-bold uppercase tracking-wider">Unverified items</p><ul className="mb-3 list-disc pl-5">{report.unverified.map((w) => <li key={w}>{w}</li>)}</ul></>)}
      <p className="text-[9pt] font-bold uppercase tracking-wider">Assumptions</p>
      <ul className="mb-3 list-disc pl-5 text-[9.5pt]">{meta.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
      <p className="mt-4 border-t border-slate-300 pt-2 text-[8.5pt] text-slate-600">
        Estimate for planning only — not a quotation, installation plan, or safety/code compliance certification. Verify quantities, coverage and policies with the manufacturer and supplier. {meta.url}
      </p>
    </div>
  );
}
