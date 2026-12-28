import { describe, it, expect } from 'vitest';
import { readEntry } from '@/utils/entry';

const read = (raw: string, unit: string) => readEntry(raw, unit).text;

describe('readEntry: everyday ways of writing a number', () => {
  it.each([
    [`12'6"`, 'ft', '12.5'], [`12' 6"`, 'ft', '12.5'], ['12’6”', 'ft', '12.5'], [`12'6''`, 'ft', '12.5'], [`12'-6"`, 'ft', '12.5'],
    ['12 ft 6 in', 'ft', '12.5'], ['12ft 6in', 'ft', '12.5'], ['12 feet 6 inches', 'ft', '12.5'], [`12'6`, 'ft', '12.5'],
    [`12' 6 3/4"`, 'ft', '12.5625'], [`8'0"`, 'ft', '8'], [`12'`, 'ft', '12'], ['12.5 ft', 'ft', '12.5'], ['12 1/2 ft', 'ft', '12 1/2'],
    [`6"`, 'ft', '0.5'], [`4"`, 'in', '4'], [`1'6"`, 'in', '18'], [`10'`, 'm', '3.048'], ['3 m', 'm', '3'], ['30 cm', 'm', '0.3'],
  ])('length %s in %s → %s', (raw, unit, want) => expect(read(raw, unit)).toBe(want));

  it.each([
    ['400 sq ft', 'ft²', '400'], ['400sqft', 'ft²', '400'], ['400 sq. ft.', 'ft²', '400'], ['400ft2', 'ft²', '400'], ['400 ft²', 'ft²', '400'],
    ['1,200 square feet', 'ft²', '1,200'], ['10 sq yd', 'ft²', '90'], ['37 m2', 'm²', '37'],
    ['350 sq ft', 'ft²/gal', '350'], ['350 sq ft per gallon', 'ft²/gal', '350'], ['350 ft²/gal', 'ft²/gal', '350'],
    ['0.6 cu ft', 'ft³', '0.6'], ['80 lbs', 'lb', '80'], ['1 gallon', 'gal', '1'], ['3.78 L', 'L', '3.78'], ['1 coat', 'coats', '1'],
  ])('%s in %s → %s', (raw, unit, want) => expect(read(raw, unit)).toBe(want));

  it.each([
    ['$45', '$', '45'], ['$ 45.50', '$', '45.50'], ['$1,250', '$', '1,250'], ['45$', '$', '45'], ['$45', 'CA$', '45'], ['CA$45', 'CA$', '45'], ['£45', '£', '45'],
    ['10%', '%', '10'], ['10 %', '%', '10'],
  ])('%s in %s → %s', (raw, unit, want) => expect(read(raw, unit)).toBe(want));

  it.each([
    ['20x10', 'ft²'], ['400 lb', 'ft²'], ['3 m', 'ft²'], ['12,5 ft', 'ft'], [`12'14"`, 'ft'], [`12.5'6"`, 'ft'], ['1e3', 'ft'], ['abc', 'ft'],
    ['£45', '$'], ['$45', 'ft'], ['350 ft²/L', 'ft²/gal'], ['10 boxes', 'pkgs'], ['about 12 ft', 'ft'],
  ])('leaves unclear entry %s in %s for validation', (raw, unit) => expect(read(raw, unit)).toBe(raw));

  it('leaves plain numbers alone and flags only changed numbers as converted', () => {
    for (const t of ['12.5', '3/4', '12 1/2', '1,200', '', ' ', '12.']) expect(readEntry(t, 'ft')).toEqual({ text: t, converted: false });
    expect(readEntry(`12'6"`, 'ft').converted).toBe(true);
    expect(readEntry('400 sq ft', 'ft²').converted).toBe(false);
    expect(read('-5 ft', 'ft')).toBe('-5');
  });
});
