import { expect } from 'vitest';
import { dec, type Dec } from '@/utils/decimal';
import type { EngineOutput } from '@/engines/common';

export const d = (v: string | number) => dec(v);
export const MATERIAL = { material: true, delivery: false, fees: false };

export function ok<T>(out: EngineOutput<T>): T {
  if (!out.ok) throw new Error('Expected success, got: ' + JSON.stringify(out.errors));
  return out.value;
}
export function errs<T>(out: EngineOutput<T>) {
  expect(out.ok).toBe(false);
  return out.ok ? [] : out.errors;
}
export function eq(actual: Dec | null | undefined, expected: string | number) {
  expect(actual, `expected ${expected}`).not.toBeNull();
  expect(actual!.toFixed(), `got ${actual?.toFixed()} expected ${expected}`).toBe(dec(expected).toFixed());
}
