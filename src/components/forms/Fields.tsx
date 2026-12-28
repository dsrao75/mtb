import { useRef, useState, type ReactNode } from 'react';
import { useField } from './FormContext';
import { readEntry } from '@/utils/entry';

interface Base {
  path: string;
  label: string;
  hint?: ReactNode;
  className?: string;
}

function Message({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  return (
    <>
      {error && (
        <p id={`${id}-error`} className="mt-1 flex items-start gap-1 text-sm font-medium text-red-700">
          <span aria-hidden="true">✕</span>
          <span>{error}</span>
        </p>
      )}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">{hint}</p>}
    </>
  );
}

const describedBy = (id: string, error?: string, hint?: ReactNode) =>
  [error ? `${id}-error` : '', hint && !error ? `${id}-hint` : ''].filter(Boolean).join(' ') || undefined;

/**
 * Numeric text input: accepts decimals, fractions (FR-01) and everyday forms such as
 * 12'6", 400 sq ft, $45 and 10%. The form stores the plain number; the field keeps
 * showing what was typed until the value or unit changes from elsewhere.
 */
export function NumberField({ path, label, hint, unit, optional, placeholder, className = '' }: Base & { unit?: string; optional?: boolean; placeholder?: string }) {
  const f = useField<string>(path);
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<{ raw: string; text: string; unit?: string; converted: boolean } | null>(null);
  const current = typed && typed.text === f.value && typed.unit === unit ? typed : null;
  const shown = current ? current.raw : f.value ?? '';
  const type = (raw: string) => {
    const entry = readEntry(raw, unit);
    setTyped({ raw, unit, ...entry });
    f.onChange(entry.text);
  };
  // Phone number pads have no foot mark, so offer it once whole feet are typed.
  const offerInches = unit === 'ft' && /^\d{1,3}$/.test(shown.trim());
  const note = current?.converted && !f.error ? `= ${current.text} ${unit}` : '';
  return (
    <div className={className}>
      <label htmlFor={f.id} className="mb-1 flex items-baseline justify-between gap-2 text-sm font-medium text-navy-900">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-slate-500">Optional</span>}
      </label>
      <div className="relative">
        <input
          ref={input}
          id={f.id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          className={`field-input ${unit ? 'pr-14' : ''} ${offerInches ? 'pointer-coarse:pr-20' : ''}`}
          value={shown}
          placeholder={placeholder}
          aria-invalid={f.error ? true : undefined}
          aria-describedby={[describedBy(f.id, f.error, hint), note ? `${f.id}-read` : ''].filter(Boolean).join(' ') || undefined}
          onChange={(e) => type(e.target.value)}
          onBlur={f.onBlur}
        />
        {offerInches && (
          <button
            type="button"
            className="absolute inset-y-0 right-9 hidden min-w-[44px] items-center justify-center text-sm font-semibold text-teal-700 pointer-coarse:flex"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => { type(`${shown.trim()}' `); input.current?.focus(); }}
          >+ in<span className="sr-only">add inches to {label.toLowerCase()}</span></button>
        )}
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500" aria-hidden="true">
            {unit}
          </span>
        )}
      </div>
      {unit && <span className="sr-only"> in {unit}</span>}
      {note && <p id={`${f.id}-read`} className="mt-1 text-sm text-slate-600">{note}</p>}
      <Message id={f.id} error={f.error} hint={hint} />
    </div>
  );
}

export function TextField({ path, label, hint, placeholder, className = '', maxLength = 120 }: Base & { placeholder?: string; maxLength?: number }) {
  const f = useField<string>(path);
  return (
    <div className={className}>
      <label htmlFor={f.id} className="mb-1 block text-sm font-medium text-navy-900">{label}</label>
      <input
        id={f.id} type="text" className="field-input" value={f.value ?? ''} placeholder={placeholder} maxLength={maxLength}
        aria-invalid={f.error ? true : undefined} aria-describedby={describedBy(f.id, f.error, hint)}
        onChange={(e) => f.onChange(e.target.value)} onBlur={f.onBlur}
      />
      <Message id={f.id} error={f.error} hint={hint} />
    </div>
  );
}

export function SelectField<T extends string>({ path, label, options, hint, className = '', onSelect }: Base & {
  options: { value: T; label: string }[];
  /** Custom handler (e.g. unit switch that converts values); defaults to setting the field. */
  onSelect?: (v: T) => void;
}) {
  const f = useField<T>(path);
  return (
    <div className={className}>
      <label htmlFor={f.id} className="mb-1 block text-sm font-medium text-navy-900">{label}</label>
      <select
        id={f.id} className="field-input" value={f.value}
        aria-describedby={describedBy(f.id, f.error, hint)}
        onChange={(e) => (onSelect ? onSelect(e.target.value as T) : f.onChange(e.target.value as T))}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Message id={f.id} error={f.error} hint={hint} />
    </div>
  );
}

export function Checkbox({ path, label, hint, className = '' }: Base) {
  const f = useField<boolean>(path);
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <input
        id={f.id} type="checkbox" checked={!!f.value} onChange={(e) => f.onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-400 accent-teal-700"
        aria-describedby={hint ? `${f.id}-hint` : undefined}
      />
      <div>
        <label htmlFor={f.id} className="cursor-pointer text-sm font-medium text-navy-900">{label}</label>
        {hint && <p id={`${f.id}-hint`} className="text-sm text-slate-600">{hint}</p>}
      </div>
    </div>
  );
}

/** Accessible segmented control built on native radio inputs. */
export function Segmented<T extends string>({ path, label, options, className = '', onSelect }: Base & { options: { value: T; label: string }[]; onSelect?: (v: T) => void }) {
  const f = useField<T>(path);
  return (
    <fieldset className={className}>
      <legend className="mb-1 text-sm font-medium text-navy-900">{label}</legend>
      <div className="inline-flex flex-wrap rounded-[10px] border border-slate-300 bg-slate-50 p-1">
        {options.map((o) => {
          const checked = f.value === o.value;
          return (
            <label
              key={o.value}
              className={`relative flex min-h-[36px] cursor-pointer items-center rounded-lg px-3 text-sm font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal-600 ${checked ? 'bg-white text-navy-900 shadow-sm ring-1 ring-slate-300' : 'text-slate-600 hover:text-navy-900'}`}
            >
              <input
                type="radio" className="sr-only" name={f.id} value={o.value} checked={checked}
                onChange={() => (onSelect ? onSelect(o.value) : f.onChange(o.value))}
              />
              {checked && <span aria-hidden="true" className="mr-1.5 text-teal-700">●</span>}
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Progressive disclosure for advanced settings (native <details>, keyboard accessible). */
export function Advanced({ title, summary, children, defaultOpen = false }: { title: string; summary?: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-[10px] border border-slate-200 bg-slate-50/60" open={defaultOpen}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-2 text-sm font-semibold text-navy-900 [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {summary && <span className="ml-2 font-normal text-slate-600">{summary}</span>}
        </span>
        <span aria-hidden="true" className="text-slate-500 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="space-y-4 border-t border-slate-200 px-4 py-4">{children}</div>
    </details>
  );
}

export function FieldGroup({ title, children, aside }: { title?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="space-y-4">
      {title && (
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{title}</h3>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export const Row = ({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) => (
  <div className={`grid gap-4 ${cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>{children}</div>
);
