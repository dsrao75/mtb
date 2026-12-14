import { useForm } from './FormContext';
import { Advanced, Checkbox, NumberField } from './Fields';
import { getIn } from '@/utils/path';
import { CURRENCIES, type CurrencyCode } from '@/utils/money';

/**
 * Delivery, other fees and tax — collapsed by default (progressive disclosure).
 * Blank means UNKNOWN; 0 means none (FR-05).
 */
export function CostFields({ prefix = '', currency, showTaxable = true, title = 'Delivery, fees & tax', defaultOpen }: {
  prefix?: string; currency: CurrencyCode; showTaxable?: boolean; title?: string; defaultOpen?: boolean;
}) {
  const f = useForm();
  const p = (k: string) => (prefix ? `${prefix}.${k}` : k);
  const unknown = ['delivery', 'fees', 'taxRate'].filter((k) => String(getIn(f.state, p(k)) ?? '').trim() === '').length;
  const sym = CURRENCIES[currency].symbol;
  return (
    <Advanced title={title} summary={unknown ? `${unknown} not entered` : 'all entered'} defaultOpen={defaultOpen}>
      <p className="text-sm text-slate-600">Leave blank if unknown — enter <strong>0</strong> if there is none. Unknown costs keep the total marked incomplete.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <NumberField path={p('delivery')} label="Delivery" unit={sym} />
        <NumberField path={p('fees')} label="Other fees" unit={sym} />
        <NumberField path={p('taxRate')} label="Tax rate" unit="%" />
      </div>
      {showTaxable && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-navy-900">Tax applies to</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Checkbox path={p('taxable.material')} label="Material" />
            <Checkbox path={p('taxable.delivery')} label="Delivery" />
            <Checkbox path={p('taxable.fees')} label="Other fees" />
          </div>
          <p className="mt-1 text-xs text-slate-600">Local tax rules are not assumed — check what your supplier taxes.</p>
        </fieldset>
      )}
    </Advanced>
  );
}
