import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { num, optNum, numOrZero, parseForm } from '@/schemas/fields';
import { areaSchema, combine, labelIssues } from '@/schemas/shared';
import { parseProjectFile, makeProjectFile, ImportError, MAX_IMPORT_BYTES, SCHEMA_VERSION } from '@/storage/types';
import { sanitizeInputs, convertUnitPaths, missingLabels } from '@/components/tools/useToolForm';
import { computeNetArea } from '@/engines/quantity/area';
import { calculateFlooring } from '@/engines/quantity/flooring';

describe('field schemas (FR-01, §18 validation gate)', () => {
  const s = z.object({ a: num({ label: 'Coverage', positive: true }), b: optNum({ label: 'Delivery', kind: 'money' }), c: numOrZero({ label: 'Minimum', kind: 'count' }) });
  it('accepts fractions; blank optional is unknown (null), blank numOrZero is 0', () => {
    const r = parseForm(s, { a: '22 1/2', b: '', c: '' });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.data.a.toFixed()).toBe('22.5'); expect(r.data.b).toBeNull(); expect(r.data.c.toFixed()).toBe('0'); }
  });
  it.each([
    [{ a: '', b: '', c: '' }, 'required'],
    [{ a: '0', b: '', c: '' }, 'zero'],
    [{ a: '-1', b: '', c: '' }, 'negative'],
    [{ a: 'NaN', b: '', c: '' }, 'invalid'],
    [{ a: 'Infinity', b: '', c: '' }, 'invalid'],
    [{ a: '1', b: '99999999999', c: '' }, 'too_large'],
    [{ a: '1', b: '', c: '2.5' }, 'not_integer'],
  ])('rejects %j with %s', (input, code) => {
    const r = parseForm(s, input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.map((i) => i.code)).toContain(code);
  });
  it('rooms mode validates only rooms and labels list errors', () => {
    const state = { areaMode: 'rooms', totalArea: 'garbage', unit: 'ft', rooms: [{ id: 'x', label: '', length: '12', width: '' , exclusions: [] }] };
    const r = combine(parseForm(areaSchema, state));
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.issues).toHaveLength(1); expect(r.issues[0]!.path).toBe('rooms.0.width'); expect(r.issues[0]!.message).toMatch(/^Room 1: /); }
    expect(missingLabels(r.ok ? [] : r.issues)).toEqual(['Room 1: room width']);
  });
  it('schema → engine pipeline reproduces the MT-04 acceptance example', () => {
    const state = { areaMode: 'rooms', totalArea: '', unit: 'ft', rooms: [
      { id: 'a', label: 'R1', length: '12', width: '10', exclusions: [] },
      { id: 'b', label: 'R2', length: '10', width: '8', exclusions: [] },
    ] };
    const r = parseForm(areaSchema, state);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const net = computeNetArea(r.data);
    expect(net.ok && net.value.net.toFixed()).toBe('200');
    const out = calculateFlooring({ area: r.data, allowancePct: num({ label: 'a' }).parse('10'), coverage: num({ label: 'c' }).parse('20'), price: null, currency: 'USD' });
    expect(out.ok && out.value.plan.packages.toFixed()).toBe('11');
  });
  it('labelIssues prefixes nested list positions', () => {
    expect(labelIssues([{ path: 'rooms.1.exclusions.0.width', code: 'x', message: 'Enter exclusion width.' }])[0]!.message).toBe('Room 2, exclusion 1: enter exclusion width.');
  });
});

describe('unit switching converts form values (FR-02)', () => {
  it('converts area and wildcard length paths', () => {
    const st = { unit: 'ft', totalArea: '100', rooms: [{ length: '10', width: '' }] };
    const m = convertUnitPaths(st, { area: ['totalArea'], length: ['rooms.*.length', 'rooms.*.width'] }, 'ft', 'm');
    expect(m.totalArea).toBe('9.290304');
    expect(m.rooms[0]!.length).toBe('3.048');
    expect(m.rooms[0]!.width).toBe('');
  });
});

describe('project import/export (§10, §18 malformed imports)', () => {
  const now = new Date().toISOString();
  const valid = makeProjectFile([{ id: 'p1', schemaVersion: SCHEMA_VERSION, name: 'Kitchen', createdAt: now, updatedAt: now,
    scenarios: [{ id: 's1', toolId: 'MT-04', name: 'Floor', inputs: { allowance: '10', rooms: [{ id: 'r', label: 'K', length: '12', width: '10', exclusions: [] }] }, assumptions: [], engineVersion: '1.0.0', savedAt: now }] }]);

  it('round-trips a valid file', () => {
    expect(parseProjectFile(JSON.stringify(valid)).projects[0]!.name).toBe('Kitchen');
  });
  it.each([
    ['not json', '{oops'],
    ['wrong format', JSON.stringify({ ...valid, format: 'other' })],
    ['unknown tool', JSON.stringify({ ...valid, projects: [{ ...valid.projects[0], scenarios: [{ ...valid.projects[0]!.scenarios[0], toolId: 'MT-99' }] }] })],
    ['newer version', JSON.stringify({ ...valid, schemaVersion: 99 })],
    ['number in inputs', JSON.stringify({ ...valid, projects: [{ ...valid.projects[0], scenarios: [{ ...valid.projects[0]!.scenarios[0], inputs: { allowance: 10 } }] }] })],
  ])('rejects %s', (_, text) => {
    expect(() => parseProjectFile(text)).toThrow(ImportError);
  });
  it('rejects files over 2 MB', () => {
    expect(() => parseProjectFile(' '.repeat(MAX_IMPORT_BYTES + 1))).toThrow(/2 MB/);
  });
  it('sanitizes loaded inputs to the tool template shape', () => {
    const template = { allowance: '', confirm: false, rooms: [{ id: '', length: '', exclusions: [] as { id: string; length: string }[] }] };
    const loaded = { allowance: '10', confirm: 'yes', extra: '<script>', rooms: [{ id: 'r', length: 5, exclusions: [{ id: 'e', length: '2', evil: 1 }] }] };
    expect(sanitizeInputs(template, loaded)).toEqual({ allowance: '10', confirm: false, rooms: [{ id: 'r', length: '', exclusions: [{ id: 'e', label: '', length: '2', width: '' }] }] });
  });
});
