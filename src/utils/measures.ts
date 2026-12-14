import { Decimal, type Dec } from './decimal';
import { parseNumber, toInputString } from './parse';

/**
 * Imperial / metric measure system for tools that mix lengths, depths, volumes
 * and weights (Lean V1.3). Values are converted to SI with exact factors
 * (1 ft = 0.3048 m, 1 lb = 0.45359237 kg); engines work in SI and the UI
 * converts back only for display, so display precision never affects results.
 */
export type MeasureSystem = 'imperial' | 'metric';
export type MeasureKind = 'length' | 'depth' | 'small' | 'area' | 'volume' | 'bulkVolume' | 'mass' | 'bulkMass' | 'density' | 'perBulkVolume' | 'perBulkMass';

export interface UnitDef {
  label: string;
  name: string;
  /** Multiply by this to get the SI value (m, m², m³, kg, kg/m³). */
  toSI: Dec;
}

const u = (label: string, name: string, toSI: Dec | string): UnitDef => ({ label, name, toSI: new Decimal(toSI) });

const LB = new Decimal('0.45359237');
const FT3 = new Decimal('0.028316846592');

export const MEASURES: Record<MeasureKind, Record<MeasureSystem, UnitDef>> = {
  length: { imperial: u('ft', 'feet', '0.3048'), metric: u('m', 'metres', '1') },
  depth: { imperial: u('in', 'inches', '0.0254'), metric: u('cm', 'centimetres', '0.01') },
  small: { imperial: u('in', 'inches', '0.0254'), metric: u('mm', 'millimetres', '0.001') },
  area: { imperial: u('ft²', 'square feet', '0.09290304'), metric: u('m²', 'square metres', '1') },
  volume: { imperial: u('ft³', 'cubic feet', FT3), metric: u('L', 'litres', '0.001') },
  bulkVolume: { imperial: u('yd³', 'cubic yards', '0.764554857984'), metric: u('m³', 'cubic metres', '1') },
  mass: { imperial: u('lb', 'pounds', LB), metric: u('kg', 'kilograms', '1') },
  bulkMass: { imperial: u('ton', 'US tons (2,000 lb)', '907.18474'), metric: u('t', 'tonnes', '1000') },
  density: { imperial: u('lb/ft³', 'pounds per cubic foot', LB.div(FT3)), metric: u('kg/m³', 'kilograms per cubic metre', '1') },
  /** Prices per bulk unit convert inversely: $45 per US ton = $49.60 per tonne. */
  perBulkVolume: { imperial: u('per yd³', 'per cubic yard', new Decimal(1).div('0.764554857984')), metric: u('per m³', 'per cubic metre', '1') },
  perBulkMass: { imperial: u('per ton', 'per US ton', new Decimal(1).div('907.18474')), metric: u('per t', 'per tonne', new Decimal(1).div('1000')) },
};

export const unitLabel = (kind: MeasureKind, system: MeasureSystem): string => MEASURES[kind][system].label;
export const toSI = (v: Dec, kind: MeasureKind, system: MeasureSystem): Dec => v.times(MEASURES[kind][system].toSI);
export const fromSI = (v: Dec, kind: MeasureKind, system: MeasureSystem): Dec => v.div(MEASURES[kind][system].toSI);

export function convertMeasure(v: Dec, kind: MeasureKind, from: MeasureSystem, to: MeasureSystem): Dec {
  return from === to ? v : fromSI(toSI(v, kind, from), kind, to);
}

/** Convert the user's typed text on a system switch; unparseable text is left for validation. */
export function convertMeasureText(text: string, kind: MeasureKind, from: MeasureSystem, to: MeasureSystem): string {
  const p = parseNumber(text);
  return p.ok ? toInputString(convertMeasure(p.value, kind, from, to)) : text;
}

/** Liquid volume for paint: US gallons or litres (1 US gal = 3.785411784 L exactly). */
export type LiquidUnit = 'gal' | 'L';
export const LIQUID_TO_L: Record<LiquidUnit, Dec> = { gal: new Decimal('3.785411784'), L: new Decimal('1') };
export const LIQUID_LABEL: Record<LiquidUnit, string> = { gal: 'gal', L: 'L' };
