import { type Dec, ZERO, sum } from '@/utils/decimal';
import { rectArea, type LengthUnit, type AreaUnit, AREA_BASE } from '@/utils/units';
import { type Issue, issue } from '../common';

export interface Rect {
  label: string;
  length: Dec;
  width: Dec;
}
export interface Room extends Rect {
  exclusions: Rect[];
}

export type AreaInput =
  | { mode: 'total'; totalArea: Dec; areaUnit: AreaUnit }
  | { mode: 'rooms'; rooms: Room[]; areaUnit: AreaUnit };

export interface RoomArea {
  label: string;
  gross: Dec;
  excluded: Dec;
  net: Dec;
}

export interface NetArea {
  net: Dec;
  rooms: RoomArea[];
}

/**
 * FR-03: multiple rectangular areas; subtract only valid exclusions; reject negative net.
 * Exclusions are user-declared as non-overlapping and inside the room; the tool cannot
 * check positions, so it rejects any exclusion that cannot fit (larger area, or both
 * sides longer than the room's longest side) and any room whose exclusions exceed it.
 */
export function computeNetArea(input: AreaInput): { ok: true; value: NetArea } | { ok: false; errors: Issue[] } {
  if (input.mode === 'total') return { ok: true, value: { net: input.totalArea, rooms: [] } };

  const len: LengthUnit = AREA_BASE[input.areaUnit];
  const errors: Issue[] = [];
  const rooms: RoomArea[] = input.rooms.map((room, i) => {
    const gross = rectArea(room.length, room.width, len, input.areaUnit);
    const longest = room.length.gt(room.width) ? room.length : room.width;
    const shortest = room.length.gt(room.width) ? room.width : room.length;
    const exAreas = room.exclusions.map((ex, j) => {
      const a = rectArea(ex.length, ex.width, len, input.areaUnit);
      const exLong = ex.length.gt(ex.width) ? ex.length : ex.width;
      const exShort = ex.length.gt(ex.width) ? ex.width : ex.length;
      if (a.gt(gross) || exLong.gt(longest) || exShort.gt(shortest)) {
        errors.push(issue(`rooms.${i}.exclusions.${j}.length`, 'exclusion_too_large', `Exclusion "${ex.label || j + 1}" is larger than ${room.label || `room ${i + 1}`}.`));
      }
      return a;
    });
    const excluded = sum(exAreas);
    const net = gross.minus(excluded);
    if (net.lt(ZERO) && !errors.some((e) => e.path.startsWith(`rooms.${i}.`))) {
      errors.push(issue(`rooms.${i}.length`, 'negative_net', `Exclusions in ${room.label || `room ${i + 1}`} add up to more than the room area.`));
    }
    return { label: room.label || `Room ${i + 1}`, gross, excluded, net };
  });
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { net: sum(rooms.map((r) => r.net)), rooms } };
}
