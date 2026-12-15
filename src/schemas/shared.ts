import { z } from 'zod';
import type { Issue } from '@/engines/common';
import type { AreaInput } from '@/engines/quantity/area';
import { AREA_BASE, AREA_OF, convertLength, type UnitSystem } from '@/utils/units';
import type { Dec } from '@/utils/decimal';
import { parseNumber } from '@/utils/parse';
import { num, optNum, taxable, text, unitSystem, type ParseResult } from './fields';
import { uid } from '@/utils/path';

/* ------------------------- Form state shapes ------------------------- */
export interface RectState { id: string; label: string; length: string; width: string }
/** `confirmed` holds the geometry key the user confirmed; it no longer matches once any size changes. */
export interface RoomState extends RectState { exclusions: RectState[]; confirmed: string }
export interface AreaState { areaMode: 'total' | 'rooms'; totalArea: string; rooms: RoomState[]; unit: UnitSystem }
export interface CostState { delivery: string; fees: string; taxRate: string; taxable: { material: boolean; delivery: boolean; fees: boolean } }

export const newRect = (label = ''): RectState => ({ id: uid('r'), label, length: '', width: '' });
export const newRoom = (label = ''): RoomState => ({ ...newRect(label), exclusions: [], confirmed: '' });

/**
 * Key of a room's measured sizes (room and each exclusion), in whole millimetres. The
 * "exclusions fit and do not overlap" confirmation stores this key, so it lapses when a
 * size changes or an exclusion is added or removed, but survives a unit switch.
 */
function geometryKey(sizes: (Dec | null)[], unit: UnitSystem): string {
  const len = AREA_BASE[AREA_OF[unit]];
  return sizes.map((d) => (d ? convertLength(d, len, 'mm').toDecimalPlaces(0).toString() : '?')).join('|');
}
const dec = (t: string) => { const p = parseNumber(t); return p.ok ? p.value : null; };
/** The key for a room as typed (used by the form to tick or untick the confirmation). */
export function roomGeometryKey(room: RoomState, unit: UnitSystem): string {
  return geometryKey([room.length, room.width, ...room.exclusions.flatMap((e) => [e.length, e.width])].map(dec), unit);
}
export const emptyCost = (): CostState => ({ delivery: '', fees: '', taxRate: '', taxable: { material: true, delivery: false, fees: false } });

export const AREA_UNIT_PATHS = {
  area: ['totalArea'],
  length: ['rooms.*.length', 'rooms.*.width', 'rooms.*.exclusions.*.length', 'rooms.*.exclusions.*.width'],
};

/* ----------------------------- Schemas ------------------------------ */
const rect = (what: string) => z.object({
  id: z.string(),
  label: text(60),
  length: num({ label: `${what} length`, positive: true }),
  width: num({ label: `${what} width`, positive: true }),
});
const room = rect('Room').extend({ exclusions: z.array(rect('Exclusion')).max(20), confirmed: z.string().max(400).optional() });

/** Net area entered directly, or as rectangular rooms with exclusions (FR-03). */
export const areaSchema = z
  .discriminatedUnion('areaMode', [
    z.object({ areaMode: z.literal('total'), totalArea: num({ label: 'Net area' }), unit: unitSystem }),
    z.object({ areaMode: z.literal('rooms'), rooms: z.array(room).min(1, 'Add at least one room.').max(30), unit: unitSystem })
      .superRefine((s, ctx) => {
        // Lean V1.3 p.03: exclusions must not overlap. Positions are not entered, so the user confirms it.
        s.rooms.forEach((r, i) => {
          if (!r.exclusions.length) return;
          const key = geometryKey([r.length, r.width, ...r.exclusions.flatMap((e) => [e.length, e.width])], s.unit);
          if (r.confirmed !== key) {
            ctx.addIssue({ code: 'custom', path: ['rooms', i, 'confirmed'], params: { code: 'confirm_exclusions' },
              message: 'Confirm that the exclusions sit inside and do not overlap each other.' });
          }
        });
      }),
  ])
  .transform((s): AreaInput =>
    s.areaMode === 'total'
      ? { mode: 'total', totalArea: s.totalArea, areaUnit: AREA_OF[s.unit] }
      : { mode: 'rooms', areaUnit: AREA_OF[s.unit], rooms: s.rooms.map((r) => ({ label: r.label, length: r.length, width: r.width, exclusions: r.exclusions })) },
  );

/** A list of numbers entered with NumberList, as Decimals. */
export const numberList = (label: string, min = 0) =>
  z.array(z.object({ id: z.string(), value: num({ label }) })).min(min, `Add at least ${min} ${label.toLowerCase()}.`).max(40).transform((xs) => xs.map((x) => x.value));

/** Delivery / fees / tax: blank = unknown (FR-05). */
export const costShape = {
  delivery: optNum({ label: 'Delivery', kind: 'money' }),
  fees: optNum({ label: 'Other fees', kind: 'money' }),
  taxRate: optNum({ label: 'Tax rate', kind: 'percent' }),
};
export { taxable };

/* ----------------------------- Helpers ------------------------------ */
const LIST_PREFIX: Record<string, (i: number) => string> = {
  rooms: (i) => `Room ${i + 1}`,
  exclusions: (i) => `exclusion ${i + 1}`,
  options: (i) => `Option ${String.fromCharCode(65 + i)}`,
  quotes: (i) => `Quote ${String.fromCharCode(65 + i)}`,
  scenarios: (i) => `Scenario ${String.fromCharCode(65 + i)}`,
  walls: (i) => `Wall ${i + 1}`,
  runs: (i) => `Run ${i + 1}`,
  doors: (i) => `Door or gap ${i + 1}`,
};

/** Prefix list-item messages ("Room 2, exclusion 1: …") so the error summary is unambiguous. */
export function labelIssues(issues: Issue[]): Issue[] {
  return issues.map((i) => {
    const parts = i.path.split('.');
    const labels: string[] = [];
    for (let k = 0; k < parts.length - 1; k++) {
      const f = LIST_PREFIX[parts[k]!];
      const n = Number(parts[k + 1]);
      if (f && Number.isInteger(n)) labels.push(f(n));
    }
    return labels.length ? { ...i, message: `${labels.join(', ')}: ${i.message.charAt(0).toLowerCase()}${i.message.slice(1)}` } : i;
  });
}

/** Merge several form parses into one result. */
export function combine<T extends unknown[]>(...results: { [K in keyof T]: ParseResult<T[K]> }): ParseResult<T> {
  const issues = results.flatMap((r) => (r.ok ? [] : r.issues));
  if (issues.length) return { ok: false, issues: labelIssues(issues) };
  return { ok: true, data: results.map((r) => (r as { data: unknown }).data) as T };
}
