import { useForm } from './FormContext';
import { NumberField } from './Fields';
import { uid } from '@/utils/path';

export interface ListItem { id: string; value: string }
export const newItem = (value = ''): ListItem => ({ id: uid('n'), value });

/** A list of numbers with add/remove (wall runs, door widths). */
export function NumberList({ path, label, unit, itemLabel, min = 0, max = 40, addLabel, hint }: {
  path: string; label: string; unit: string; itemLabel: string; min?: number; max?: number; addLabel: string; hint?: string;
}) {
  const f = useForm();
  const items = ((f.state as Record<string, unknown>)[path] as ListItem[]) ?? [];
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-navy-900">{label}</legend>
      {items.map((it, i) => (
        <div key={it.id} className="grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField path={`${path}.${i}.value`} label={`${itemLabel} ${i + 1}`} unit={unit} />
          {items.length > min && (
            <button type="button" className="btn btn-ghost btn-sm mb-1" onClick={() => f.set(path, items.filter((_, k) => k !== i))} aria-label={`Remove ${itemLabel.toLowerCase()} ${i + 1}`}>Remove</button>
          )}
        </div>
      ))}
      {items.length < max && <button type="button" className="btn btn-ghost btn-sm" onClick={() => f.set(path, [...items, newItem()])}>{addLabel}</button>}
      {hint && <p className="text-sm text-slate-600">{hint}</p>}
    </fieldset>
  );
}
