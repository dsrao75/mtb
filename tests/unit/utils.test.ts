import { describe, it, expect } from 'vitest';
import { parseNumber } from '@/utils/parse';
import { convertLength, convertArea, rectArea, convertLengthText } from '@/utils/units';
import { roundMoney, formatMoney, formatQty } from '@/utils/money';
import { csvCell, toCsv } from '@/utils/csv';
import { d, eq } from './helpers';

describe('parseNumber (FR-01)', () => {
  it.each([
    ['12', '12'], ['12.5', '12.5'], ['.75', '0.75'], ['3/4', '0.75'], ['12 1/2', '12.5'],
    ['12-1/2', '12.5'], ['1,250.5', '1250.5'], ['  7 ', '7'], ['-3', '-3'],
  ])('accepts %s', (input, expected) => {
    const p = parseNumber(input);
    expect(p.ok).toBe(true);
    if (p.ok) eq(p.value, expected);
  });
  it.each(['abc', '1.2.3', '12,5', '1e3', 'Infinity', 'NaN', '1/', '--1', '12 ft'])('rejects %s', (input) => {
    expect(parseNumber(input).ok).toBe(false);
  });
  it('rejects division by zero and empty', () => {
    expect(parseNumber('1/0')).toEqual({ ok: false, reason: 'division' });
    expect(parseNumber('   ')).toEqual({ ok: false, reason: 'empty' });
  });
});

describe('units (FR-02)', () => {
  it('1 ft = 12 in = 0.3048 m exactly', () => {
    eq(convertLength(d(1), 'ft', 'in'), 12);
    eq(convertLength(d(1), 'ft', 'm'), '0.3048');
    eq(convertLength(d(12), 'in', 'm'), '0.3048');
    eq(convertLength(d(3), 'ft', 'yd'), 1);
  });
  it('area conversions are exact squares', () => {
    eq(convertArea(d(1), 'ft2', 'm2'), '0.09290304');
    eq(convertArea(d(9), 'ft2', 'yd2'), 1);
    eq(rectArea(d(12), d(12), 'in', 'ft2'), 1);
  });
  it('switching units converts values, not labels', () => {
    expect(convertLengthText('10', 'ft', 'm')).toBe('3.048');
    expect(convertLengthText('3.048', 'm', 'ft')).toBe('10');
    expect(convertLengthText('oops', 'ft', 'm')).toBe('oops');
  });
});

describe('money', () => {
  it('rounds half-up to minor units', () => {
    eq(roundMoney(d('58.245')), '58.25');
    eq(roundMoney(d('58.244')), '58.24');
  });
  it('formats with currency label and unknowns', () => {
    expect(formatMoney(d('861.24'))).toBe('$861.24');
    expect(formatMoney(d('1200'))).toBe('$1,200.00');
    expect(formatMoney(d('-30'))).toBe('−$30.00');
    expect(formatMoney(null)).toBe('Unknown');
    expect(formatMoney(d(5), 'EUR')).toBe('€5.00');
    expect(formatQty(d('302.50'))).toBe('302.5');
  });
});

describe('CSV injection protection (SEC-02)', () => {
  it('neutralizes formula-like text and quotes cells', () => {
    expect(csvCell('=SUM(A1)')).toBe(`"'=SUM(A1)"`);
    expect(csvCell('+1')).toBe(`"'+1"`);
    expect(csvCell('@cmd')).toBe(`"'@cmd"`);
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(-5)).toBe('-5');
    expect(toCsv([['a', 'b'], [1, null]])).toBe('"a","b"\r\n1,""\r\n');
  });
});
