import { useMemo } from 'react';
import { z } from 'zod';
import { ToolShell } from './ToolShell';
import { useToolForm } from './useToolForm';
import { plural } from './fmt';
import { useForm } from '@/components/forms/FormContext';
import { FieldGroup, NumberField, Row, Segmented, SelectField, TextField } from '@/components/forms/Fields';
import { CompareTable, Metric, MetricGrid, Notice, StatusBanner } from '@/components/results/Results';
import type { Report } from '@/components/results/report';
import { currency, lengthUnit, num, optNum, parseForm, text } from '@/schemas/fields';
import { combine } from '@/schemas/shared';
import { calculateWallpaper, WALLPAPER_ENGINE_VERSION, type WallResult } from '@/engines/wallpaper/wallpaper';
import { CURRENCIES, formatMoney, formatQty, type CurrencyCode } from '@/utils/money';
import { convertLengthText, LENGTH_LABEL, type LengthUnit } from '@/utils/units';
import { expandPaths, getIn, setIn, uid } from '@/utils/path';
import type { Issue } from '@/engines/common';
import type { Dec } from '@/utils/decimal';

interface W { id: string; label: string; width: string; height: string }
type State = { lenUnit: LengthUnit; walls: W[]; rollWidth: string; rollLength: string; trim: string; match: 'random' | 'straight'; repeat: string; pricePerRoll: string; currency: CurrencyCode };

const newWall = (label = ''): W => ({ id: uid('w'), label, width: '', height: '' });
const initial = (): State => ({ lenUnit: 'ft', walls: [newWall()], rollWidth: '', rollLength: '', trim: '', match: 'straight', repeat: '', pricePerRoll: '', currency: 'USD' });
const example = (): State => ({ ...initial(), walls: [{ ...newWall('Feature wall'), width: '12', height: '8' }], rollWidth: '2', rollLength: '30', trim: '0.5', match: 'straight', repeat: '2' });

const LEN_PATHS = ['walls.*.width', 'walls.*.height', 'rollWidth', 'rollLength', 'trim', 'repeat'];

const base = z.object({
  lenUnit: lengthUnit, walls: z.array(z.object({ id: z.string(), label: text(60), width: num({ label: 'Wall width', positive: true }), height: num({ label: 'Wall height', positive: true }) })).min(1).max(30),
  rollWidth: num({ label: 'Roll width', positive: true }), rollLength: num({ label: 'Roll length', positive: true }), trim: num({ label: 'Trim allowance' }),
  pricePerRoll: optNum({ label: 'Price per roll', kind: 'money' }), currency,
});
const matchSchema = z.discriminatedUnion('match', [
  z.object({ match: z.literal('random') }),
  z.object({ match: z.literal('straight'), repeat: num({ label: 'Pattern repeat', positive: true }) }),
]);

export const ASSUMPTIONS = [
  'Strips per wall = ceil(wall width ÷ roll width).',
  'Cut length = height + trim (random match), or rounded up to a whole number of pattern repeats (straight match).',
  'Strips per roll = floor(roll length ÷ cut length); rolls = ceil(strips ÷ strips per roll).',
  'Walls with different cut lengths are grouped and summed — no reuse of offcuts between groups (conservative).',
  'Openings (doors, windows) are not deducted.',
];

function WallsEditor({ unit }: { unit: string }) {
  const f = useForm();
  const s = f.state as State;
  return (
    <div className="space-y-3">
      {s.walls.map((w, i) => (
        <div key={w.id} className="grid items-end gap-3 rounded-[10px] border border-slate-200 p-3 sm:grid-cols-[1.3fr_1fr_1fr_auto]">
          <TextField path={`walls.${i}.label`} label="Wall" placeholder={`Wall ${i + 1}`} maxLength={60} />
          <NumberField path={`walls.${i}.width`} label="Width" unit={unit} />
          <NumberField path={`walls.${i}.height`} label="Height" unit={unit} />
          {s.walls.length > 1 ? <button type="button" className="btn btn-ghost btn-sm mb-1" onClick={() => f.set('walls', s.walls.filter((_, k) => k !== i))} aria-label={`Remove wall ${i + 1}`}>Remove</button> : <span />}
        </div>
      ))}
      {s.walls.length < 30 && <button type="button" className="btn btn-ghost w-full border-dashed" onClick={() => f.set('walls', [...s.walls, newWall()])}>+ Add wall</button>}
    </div>
  );
}

/** Strip layout diagram for one wall (SVG used only where it aids understanding). */
function WallDiagram({ wall, width, height, rollWidth, unit }: { wall: WallResult; width: Dec; height: Dec; rollWidth: Dec; unit: string }) {
  const W = 300, H = Math.max(80, Math.min(200, (height.toNumber() / width.toNumber()) * W));
  const strips = Math.min(wall.strips.toNumber(), 60);
  const stripW = (rollWidth.toNumber() / width.toNumber()) * W;
  return (
    <figure className="card p-3">
      <svg viewBox={`0 0 ${W + 2} ${H + 2}`} className="w-full" role="img" aria-label={`${wall.label}: ${strips} strips of ${formatQty(rollWidth)} ${unit} across ${formatQty(width)} ${unit}.`}>
        <rect x="1" y="1" width={W} height={H} fill="#f8fafc" stroke="#142b3a" strokeWidth="1.5" />
        {Array.from({ length: strips }, (_, k) => (
          <rect key={k} x={1 + k * stripW} y="1" width={Math.min(stripW, W - k * stripW)} height={H} fill={k % 2 ? '#ccfbf1' : '#f0fdfa'} stroke="#0f766e" strokeWidth="0.75" />
        ))}
      </svg>
      <figcaption className="mt-2 text-sm text-slate-600"><strong className="text-navy-900">{wall.label}</strong> · {formatQty(wall.strips)} {plural(wall.strips, 'strip')} · cut {formatQty(wall.cutLength)} {unit}</figcaption>
    </figure>
  );
}

export default function WallpaperRoll() {
  const form = useToolForm<State>({ toolId: 'MT-08', initial, example });
  const s = form.state;
  const u = LENGTH_LABEL[s.lenUnit];
  const L = (v: Dec) => `${formatQty(v)} ${u}`;

  const { issues, result } = useMemo(() => {
    const parsed = combine(parseForm(base, s), parseForm(matchSchema, s));
    if (!parsed.ok) return { issues: parsed.issues, result: null };
    const [v, m] = parsed.data;
    const out = calculateWallpaper({ walls: v.walls, rollWidth: v.rollWidth, rollLength: v.rollLength, trim: v.trim, match: m.match, repeat: m.match === 'straight' ? m.repeat : null, pricePerRoll: v.pricePerRoll, currency: v.currency });
    return out.ok ? { issues: [] as Issue[], result: { r: out.value, v, m } } : { issues: out.errors, result: null };
  }, [s]);

  const view = result && (() => {
    const { r, v, m } = result;
    const headline = r.feasible ? `${formatQty(r.totalRolls)} ${plural(r.totalRolls!, 'roll')} for ${formatQty(r.totalStrips)} strips${r.cost ? ` — ${formatMoney(r.cost, v.currency)}` : ''}` : 'Infeasible: a cut length is longer than the roll';
    const report: Report = {
      headline,
      inputs: [...v.walls.map((w, i) => [w.label || `Wall ${i + 1}`, `${L(w.width)} × ${L(w.height)}`] as [string, string]), ['Roll', `${L(v.rollWidth)} × ${L(v.rollLength)}`], ['Trim', L(v.trim)], ['Match', m.match === 'straight' ? `Straight, repeat ${L(m.repeat)}` : 'Random']],
      sections: [{ title: 'Cut groups', rows: r.groups.map((g) => [`Cut ${L(g.cutLength)}`, g.rolls ? `${formatQty(g.strips)} strips · ${formatQty(g.stripsPerRoll)}/roll · ${formatQty(g.rolls)} rolls` : 'Infeasible — cut longer than roll'] as [string, string]) }],
      warnings: r.feasible ? [] : ['At least one cut length exceeds the roll length.'],
      unverified: ['Manufacturer hanging instructions and initial pattern alignment.'],
    };
    const ui = (
      <div className="space-y-4">
        {!r.feasible && <StatusBanner level="red" title="Infeasible — not zero rolls">One or more cut lengths are longer than a roll ({L(v.rollLength)}). Choose a longer roll or check the measurements.</StatusBanner>}
        <MetricGrid cols={3}>
          <Metric tone={r.feasible ? 'primary' : 'bad'} big label="Rolls" value={r.feasible ? formatQty(r.totalRolls) : 'Infeasible'} sub={r.cost ? formatMoney(r.cost, v.currency) : undefined} />
          <Metric big label="Strips" value={formatQty(r.totalStrips)} />
          <Metric big label="Cut length" value={r.groups.length === 1 ? L(r.groups[0]!.cutLength) : `${r.groups.length} lengths`} sub={m.match === 'straight' ? 'Rounded to whole repeats' : 'Height + trim'} />
        </MetricGrid>
        <CompareTable caption="Cut groups (no reuse between groups)" columns={r.groups.map((g) => `Cut ${L(g.cutLength)}`)}
          rows={[
            { label: 'Strips', cells: r.groups.map((g) => formatQty(g.strips)) },
            { label: 'Strips per roll', cells: r.groups.map((g) => (g.stripsPerRoll.isZero() ? '0 — too long' : formatQty(g.stripsPerRoll))) },
            { label: 'Rolls', strong: true, cells: r.groups.map((g) => (g.rolls ? formatQty(g.rolls) : 'Infeasible')) },
          ]} />
        <div className="grid gap-3 sm:grid-cols-2">
          {r.walls.slice(0, 4).map((w, i) => <WallDiagram key={i} wall={w} width={v.walls[i]!.width} height={v.walls[i]!.height} rollWidth={v.rollWidth} unit={u} />)}
        </div>
        <Notice level="amber">Verify the manufacturer’s instructions and initial pattern alignment. Half-drop and complex matches, and openings, are not modeled.</Notice>
      </div>
    );
    return { ui, report, announcement: headline };
  })();

  const changeUnit = (to: LengthUnit) => form.update((st) => {
    let next: State = st;
    for (const pat of LEN_PATHS) for (const p of expandPaths(next, pat)) next = setIn(next, p, convertLengthText(String(getIn(next, p) ?? ''), st.lenUnit, to));
    return { ...next, lenUnit: to };
  });

  return (
    <ToolShell toolId="MT-08" engineVersion={WALLPAPER_ENGINE_VERSION} form={form} issues={issues} currency
      controls={<SelectField path="lenUnit" label="Length unit" options={(['ft', 'in', 'm', 'cm'] as LengthUnit[]).map((x) => ({ value: x, label: LENGTH_LABEL[x] }))} onSelect={changeUnit} hint="Switching converts your values." />}
      result={view?.ui ?? null} report={view?.report ?? null} announcement={view?.announcement ?? ''} assumptions={ASSUMPTIONS}>
      <FieldGroup title="1 · Walls"><WallsEditor unit={u} /></FieldGroup>
      <FieldGroup title="2 · Roll & pattern">
        <Row>
          <NumberField path="rollWidth" label="Roll width" unit={u} />
          <NumberField path="rollLength" label="Roll length" unit={u} />
        </Row>
        <NumberField path="trim" label="Trim allowance (top + bottom total)" unit={u} hint="Commonly a few inches / 5–10 cm in total." />
        <Segmented path="match" label="Pattern match" options={[{ value: 'straight', label: 'Straight match' }, { value: 'random', label: 'Random / free match' }]} />
        {s.match === 'straight' && <NumberField path="repeat" label="Pattern repeat" unit={u} hint="Vertical repeat printed on the label." />}
        <NumberField path="pricePerRoll" label="Price per roll" unit={CURRENCIES[s.currency].symbol} optional />
      </FieldGroup>
    </ToolShell>
  );
}
