import { describe, it, expect } from 'vitest';
import { areaSchema, newRoom, roomGeometryKey, type AreaState, type RoomState } from '@/schemas/shared';
import { parseForm } from '@/schemas/fields';
import { computeNetArea } from '@/engines/quantity/area';

/** Lean V1.3 p.03 / remediation MTB-05: exclusions need an explicit "fit and do not overlap" confirmation. */
const wall = (): RoomState => ({
  ...newRoom('Wall'), length: '20', width: '10',
  exclusions: [{ id: 'd', label: 'Door', length: '3', width: '7' }, { id: 'w', label: 'Window', length: '4', width: '3' }],
});
const state = (room: RoomState, unit: AreaState['unit'] = 'ft'): AreaState => ({ areaMode: 'rooms', totalArea: '', rooms: [room], unit });

describe('opening confirmation', () => {
  it('blocks a result until the exclusions are confirmed', () => {
    const r = parseForm(areaSchema, state(wall()));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues).toEqual([expect.objectContaining({ path: 'rooms.0.confirmed', code: 'confirm_exclusions' })]);
  });

  it('20 × 10 ft wall, 3 × 7 door, 4 × 3 window → gross 200, excluded 33, net 167 ft² once confirmed', () => {
    const room = wall();
    room.confirmed = roomGeometryKey(room, 'ft');
    const r = parseForm(areaSchema, state(room));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const net = computeNetArea(r.data);
    expect(net.ok && net.value.rooms[0]!.gross.toString()).toBe('200');
    expect(net.ok && net.value.rooms[0]!.excluded.toString()).toBe('33');
    expect(net.ok && net.value.net.toString()).toBe('167');
  });

  it('lapses when a size changes or an exclusion is added', () => {
    const room = wall();
    room.confirmed = roomGeometryKey(room, 'ft');
    expect(parseForm(areaSchema, state({ ...room, length: '21' })).ok).toBe(false);
    expect(parseForm(areaSchema, state({ ...room, exclusions: [...room.exclusions, { id: 'x', label: '', length: '1', width: '1' }] })).ok).toBe(false);
  });

  it('survives a switch to metric (same geometry)', () => {
    const room = wall();
    room.confirmed = roomGeometryKey(room, 'ft');
    const metric: RoomState = { ...room, length: '6.096', width: '3.048',
      exclusions: [{ id: 'd', label: 'Door', length: '0.9144', width: '2.1336' }, { id: 'w', label: 'Window', length: '1.2192', width: '0.9144' }] };
    expect(parseForm(areaSchema, state(metric, 'm')).ok).toBe(true);
  });

  it('rooms without exclusions need no confirmation; oversized exclusions are still rejected', () => {
    expect(parseForm(areaSchema, state({ ...newRoom(), length: '10', width: '8' })).ok).toBe(true);
    const big: RoomState = { ...newRoom(), length: '4', width: '4', exclusions: [{ id: 'b', label: '', length: '5', width: '5' }] };
    big.confirmed = roomGeometryKey(big, 'ft');
    const r = parseForm(areaSchema, state(big));
    expect(r.ok).toBe(true);
    if (r.ok) expect(computeNetArea(r.data).ok).toBe(false);
  });
});
