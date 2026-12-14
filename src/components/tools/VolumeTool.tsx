import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { FieldGroup, NumberField, Row, Segmented } from '@/components/forms/Fields';
import { packageView } from '@/components/results/PackageResult';
import { currency, num, numOrZero, optNum, parseForm } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateVolume, VOLUME_ENGINE_VERSION, type Supply, type VolumeSource } from '@/engines/materials/volume';
import type { ToolId } from '@/config/tools';
import type { Issue } from '@/engines/common';
import type { Dec } from '@/utils/decimal';
import { CURRENCIES, formatMoney, formatQty, type CurrencyCode } from '@/utils/money';
import { MEASURES, fromSI, toSI, unitLabel, type MeasureKind, type MeasureSystem } from '@/utils/measures';

/** MT-12 concrete, MT-14 mulch, MT-15 gravel: volume = area × depth, bought by bag or bulk. */
export type VolumeKind = 'concrete' | 'mulch' | 'gravel';
type Source = 'dims' | 'area' | 'volume';
type Buy = 'bag' | 'bagMass' | 'bulk' | 'bulkMass';

interface Config {
  toolId: ToolId;
  material: string;
  sources: Source[];
  buys: Buy[];
  density: boolean;
  bagLabel: string;
  bulkLabel: string;
  depthLabel: string;
  example: Partial<State>;
  limitation: string;
}

const BUY_LABEL: Record<Buy, string> = { bag: 'Bags (by volume)', bagMass: 'Bags (by weight)', bulk: 'Bulk (by volume)', bulkMass: 'Bulk (by weight)' };
const SOURCE_LABEL: Record<Source, string> = { dims: 'Length × width', area: 'Area', volume: 'Volume' };

export const VOLUME_TOOLS: Record<VolumeKind, Config> = {
  concrete: {
    toolId: 'MT-12', material: 'concrete', sources: ['dims', 'volume'], buys: ['bag', 'bulk'], density: false,
    bagLabel: 'Bag yield', bulkLabel: 'Ready-mix order increment', depthLabel: 'Thickness',
    example: { source: 'dims', length: '10', width: '10', depth: '4', allowance: '10', buy: 'bag', bagSize: '0.6', price: '6.50' },
    limitation: 'Volume only. No mix design, strength, reinforcement, sub-base or structural advice. Bag yield comes from the bag; ready-mix is rounded only to the increment you enter, so confirm the order with your supplier.',
  },
  mulch: {
    toolId: 'MT-14', material: 'mulch', sources: ['area', 'dims'], buys: ['bag', 'bulk'], density: false,
    bagLabel: 'Bag volume', bulkLabel: 'Bulk order increment', depthLabel: 'Depth',
    example: { source: 'area', area: '120', depth: '3', allowance: '', buy: 'bag', bagSize: '2', price: '4.50' },
    limitation: 'Volume only. Settling and compaction are not modelled and no density is assumed. Bag and bulk volumes come from your supplier.',
  },
  gravel: {
    toolId: 'MT-15', material: 'gravel', sources: ['area', 'dims'], buys: ['bulkMass', 'bulk', 'bag', 'bagMass'], density: true,
    bagLabel: 'Bag size', bulkLabel: 'Order increment', depthLabel: 'Depth',
    example: { source: 'area', area: '100', depth: '3', allowance: '', density: '100', buy: 'bulkMass', increment: '', incrementMass: '', bulkMassPrice: '45' },
    limitation: 'No density, compaction or settling is assumed. Weight is shown only from the bulk density your supplier gives for this exact material. No base, drainage or load advice.',
  },
};

export const volumeToolAssumptions = (k: VolumeKind): string[] => [
  k === 'concrete' ? 'Volume = length × width × thickness, converted with exact factors (1 ft = 0.3048 m).' : 'Volume = area × depth, converted with exact factors (1 ft = 0.3048 m).',
  'Planned volume = volume × (1 + allowance). Allowance is extra you choose, not measured waste.',
  ...(VOLUME_TOOLS[k].density ? ['Weight = volume × the bulk density you enter. Without a density, only volume is shown.'] : []),
  'Bags = ceil(planned ÷ bag size). Bulk orders are rounded up only to an order increment you enter.',
  'A blank price stays unknown; the quantity is still shown.',
];

interface State {
  system: MeasureSystem; source: Source; length: string; width: string; area: string; depth: string; volume: string;
  allowance: string; density: string; buy: Buy; bagSize: string; bagMass: string; increment: string; incrementMass: string;
  /** Price per bag; per bulk volume unit; per bulk weight unit (converted on a unit switch). */
  price: string; bulkPrice: string; bulkMassPrice: string; currency: CurrencyCode;
}

const MEASURE_PATHS: Record<string, MeasureKind> = {
  length: 'length', width: 'length', area: 'area', depth: 'depth', volume: 'bulkVolume', density: 'density',
  bagSize: 'volume', bagMass: 'mass', increment: 'bulkVolume', incrementMass: 'bulkMass',
  bulkPrice: 'perBulkVolume', bulkMassPrice: 'perBulkMass',
};

/** Measure the buying quantity is shown in. */
const BUY_KIND: Record<Buy, MeasureKind> = { bag: 'volume', bagMass: 'mass', bulk: 'bulkVolume', bulkMass: 'bulkMass' };

export default function VolumeTool({ kind }: { kind: VolumeKind }) {
  const c = VOLUME_TOOLS[kind];
  const initial = (): State => ({
    system: 'imperial', source: c.sources[0]!, length: '', width: '', area: '', depth: '', volume: '', allowance: kind === 'concrete' ? '10' : '',
    density: '', buy: c.buys[0]!, bagSize: '', bagMass: '', increment: '', incrementMass: '', price: '', bulkPrice: '', bulkMassPrice: '', currency: 'USD',
  });
  const example = (): State => ({ ...initial(), ...c.example, system: 'imperial' });
  const form = useToolForm<State>({ toolId: c.toolId, initial, example, measurePaths: MEASURE_PATHS });
  const s = form.state;
  const sys = s.system;
  const L = (k: MeasureKind) => unitLabel(k, sys);
  const money = (v: Dec | null) => formatMoney(v, s.currency);
  const sym = CURRENCIES[s.currency].symbol;
  const assumptions = volumeToolAssumptions(kind);
  const pricePer = s.buy === 'bag' || s.buy === 'bagMass' ? 'bag' : L(BUY_KIND[s.buy]);
  const pricePath = s.buy === 'bulk' ? 'bulkPrice' : s.buy === 'bulkMass' ? 'bulkMassPrice' : 'price';

  const schema = useMemo(() => z.object({
    allowance: numOrZero({ label: 'Allowance', kind: 'percent' }),
    [pricePath]: optNum({ label: `Price per ${pricePer}`, kind: 'money' }),
    currency,
    density: c.density ? optNum({ label: 'Bulk density', positive: true }) : z.string().transform((): Dec | null => null),
    ...(s.source === 'dims'
      ? { length: num({ label: 'Length' }), width: num({ label: 'Width' }), depth: num({ label: c.depthLabel }) }
      : s.source === 'area' ? { area: num({ label: 'Area' }), depth: num({ label: c.depthLabel }) } : { volume: num({ label: 'Volume' }) }),
    ...(s.buy === 'bag' ? { bagSize: num({ label: c.bagLabel, positive: true }) }
      : s.buy === 'bagMass' ? { bagMass: num({ label: 'Bag weight', positive: true }) }
      : s.buy === 'bulk' ? { increment: optNum({ label: c.bulkLabel, positive: true }) }
      : { incrementMass: optNum({ label: c.bulkLabel, positive: true }) }),
  }), [c, s.source, s.buy, pricePer, pricePath]);

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(schema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    type V = { allowance: Dec; price: Dec | null; currency: CurrencyCode; density: Dec | null } & Partial<Record<'length' | 'width' | 'depth' | 'area' | 'volume' | 'bagSize' | 'bagMass' | 'increment' | 'incrementMass' | 'bulkPrice' | 'bulkMassPrice', Dec | null>>;
    const raw = parsed.data[0] as unknown as V;
    const v: V = { ...raw, price: (pricePath === 'price' ? raw.price : raw[pricePath]) ?? null };
    const si = (k: MeasureKind, x: Dec | null | undefined) => (x === null || x === undefined ? null : toSI(x, k, sys));
    const source: VolumeSource = s.source === 'dims'
      ? { mode: 'dims', length: si('length', v.length)!, width: si('length', v.width)!, depth: si('depth', v.depth)! }
      : s.source === 'area' ? { mode: 'area', area: si('area', v.area)!, depth: si('depth', v.depth)! } : { mode: 'volume', volume: si('bulkVolume', v.volume)! };
    const supply: Supply = s.buy === 'bag' ? { kind: 'bag', measure: 'volume', size: si('volume', v.bagSize)! }
      : s.buy === 'bagMass' ? { kind: 'bag', measure: 'mass', size: si('mass', v.bagMass)! }
      : s.buy === 'bulk' ? { kind: 'bulk', measure: 'volume', increment: si('bulkVolume', v.increment), priceUnit: MEASURES.bulkVolume[sys].toSI }
      : { kind: 'bulk', measure: 'mass', increment: si('bulkMass', v.incrementMass), priceUnit: MEASURES.bulkMass[sys].toSI };
    const out = calculateVolume({ source, allowancePct: v.allowance, density: si('density', v.density), supply, price: v.price, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v } } : { issues: out.errors, result: null };
  }, [s, schema, sys, pricePath]);

  const view = result && (() => {
    const { r, v } = result;
    const k = BUY_KIND[s.buy];
    const d = (x: Dec) => fromSI(x, k, sys);
    const net = r.measure === 'mass' ? r.netMass! : r.netVolume;
    const q = (x: Dec, kk: MeasureKind) => `${formatQty(fromSI(x, kk, sys))} ${L(kk)}`;
    const volMetrics = [{ label: 'Planned volume', value: q(r.plannedVolume, 'bulkVolume'), sub: q(r.plannedVolume, 'volume') }];
    const massMetrics = r.plannedMass ? [{ label: 'Planned weight', value: q(r.plannedMass, 'bulkMass'), sub: q(r.plannedMass, 'mass') }] : [];
    const sourceRows: [string, string][] = s.source === 'dims'
      ? [['Length', `${formatQty(v.length!)} ${L('length')}`], ['Width', `${formatQty(v.width!)} ${L('length')}`], [c.depthLabel, `${formatQty(v.depth!)} ${L('depth')}`]]
      : s.source === 'area' ? [['Area', `${formatQty(v.area!)} ${L('area')}`], [c.depthLabel, `${formatQty(v.depth!)} ${L('depth')}`]] : [['Volume', `${formatQty(v.volume!)} ${L('bulkVolume')}`]];
    const isBag = s.buy === 'bag' || s.buy === 'bagMass';
    return packageView({
      material: c.material, pkg: isBag ? ['bag', 'bags'] : ['order increment', 'order increments'], packages: r.packages, unit: L(k),
      net: d(net), planned: d(r.planned), purchased: d(r.purchased), surplus: d(r.surplus), cost: r.cost, priceLabel: `price per ${pricePer}`, money,
      inputs: [
        ...sourceRows, ['Allowance', `${formatQty(v.allowance)}%`],
        ...(v.density ? [['Bulk density', `${formatQty(v.density)} ${L('density')}`] as [string, string]] : []),
        ['Buying', BUY_LABEL[s.buy]], [`Price per ${pricePer}`, money(v.price)],
      ],
      details: [['Net volume', `${q(r.netVolume, 'bulkVolume')} (${q(r.netVolume, 'volume')})`], ...(r.netMass ? [['Net weight', `${q(r.netMass, 'bulkMass')} (${q(r.netMass, 'mass')})`] as [string, string]] : [])],
      metrics: [...volMetrics, ...massMetrics],
      warnings: c.density && !r.plannedMass ? ['Weight not shown: enter the bulk density your supplier gives to convert volume to weight.'] : [],
      unverified: [c.density ? 'Bulk density and compaction to be confirmed with the supplier.' : `Bag and order sizes for this ${c.material} to be confirmed with the supplier.`],
      limitation: c.limitation,
    });
  })();

  const sourceOpts = c.sources.map((x) => ({ value: x, label: SOURCE_LABEL[x] }));
  const buyOpts = c.buys.map((x) => ({ value: x, label: BUY_LABEL[x] }));

  return (
    <ToolShell toolId={c.toolId} engineVersion={VOLUME_ENGINE_VERSION} form={form} issues={issues} measureSystem currency
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={assumptions}>
      <FieldGroup title="1 · Size">
        <Segmented path="source" label="Enter the size as" options={sourceOpts} />
        {s.source === 'dims' && (
          <Row cols={3}>
            <NumberField path="length" label="Length" unit={L('length')} />
            <NumberField path="width" label="Width" unit={L('length')} />
            <NumberField path="depth" label={c.depthLabel} unit={L('depth')} />
          </Row>
        )}
        {s.source === 'area' && (
          <Row>
            <NumberField path="area" label="Area" unit={L('area')} />
            <NumberField path="depth" label={c.depthLabel} unit={L('depth')} />
          </Row>
        )}
        {s.source === 'volume' && <NumberField path="volume" label="Volume" unit={L('bulkVolume')} />}
        <NumberField path="allowance" label="Allowance" unit="%" optional hint={kind === 'concrete' ? 'Extra for uneven sub-base, spillage and form movement.' : 'Optional extra you choose. Blank = none.'} />
        {c.density && <NumberField path="density" label="Bulk density" unit={L('density')} optional hint="From your supplier for this exact material. Needed to buy by weight." />}
      </FieldGroup>
      <FieldGroup title="2 · Buying">
        <Segmented path="buy" label="Buy as" options={buyOpts} />
        <Row>
          {s.buy === 'bag' && <NumberField path="bagSize" label={c.bagLabel} unit={L('volume')} hint="Printed on the bag." />}
          {s.buy === 'bagMass' && <NumberField path="bagMass" label="Bag weight" unit={L('mass')} />}
          {s.buy === 'bulk' && <NumberField path="increment" label={c.bulkLabel} unit={L('bulkVolume')} optional hint="Blank = show the exact volume." />}
          {s.buy === 'bulkMass' && <NumberField path="incrementMass" label={c.bulkLabel} unit={L('bulkMass')} optional hint="Blank = show the exact weight." />}
          <NumberField key={pricePath} path={pricePath} label={`Price per ${pricePer}`} unit={sym} optional />
        </Row>
      </FieldGroup>
    </ToolShell>
  );
}
