import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { ceilSafe, planPackages } from '@/engines/materials/plan';
import { calculatePaint } from '@/engines/materials/paint';
import { calculateVolume, type VolumeInput } from '@/engines/materials/volume';
import { calculateAreaCoverage } from '@/engines/materials/areaCoverage';
import { calculateLinear } from '@/engines/materials/linear';
import { calculateDeck } from '@/engines/materials/deck';
import { calculateBudget } from '@/engines/pricing/budget';
import { CATEGORY_ORDER, TOOLS, toolById } from '@/config/tools';
import { matchTools } from '@/components/site/ToolDirectory';
import { MEASURES, convertMeasure, fromSI, toSI } from '@/utils/measures';
import { LIQUID_TO_L } from '@/utils/measures';
import type { AreaInput } from '@/engines/quantity/area';
import { d, eq, errs, ok, MATERIAL } from './helpers';

const total = (n: number | string): AreaInput => ({ mode: 'total', totalArea: d(n), areaUnit: 'ft2' });
const ft = (v: number | string) => toSI(d(v), 'length', 'imperial');
const inch = (v: number | string) => toSI(d(v), 'depth', 'imperial');

describe('Lean V1.3 shared quantity rule', () => {
  it('rounds the ratio to 20 places before the ceiling (2/3 × 3 → 2, not 3)', () => {
    eq(ceilSafe(d(2).div(3).times(3)), 2);
    eq(planPackages(d(2).div(3), d(200), d(2)).packages, 1);
  });
  it('zero demand → zero packages even with a minimum; minimum applies to positive demand', () => {
    eq(planPackages(d(0), d(10), d(5), d(3)).packages, 0);
    eq(planPackages(d(1), d(0), d(5), d(3)).packages, 3);
  });
  it('exact multiples are not rounded up and surplus is never negative', () => {
    const p = planPackages(d(320), d(10), d(32));
    eq(p.packages, 11); eq(p.surplus, 0);
  });
  it('unit factors are exact', () => {
    eq(convertMeasure(d(1), 'bulkVolume', 'imperial', 'metric'), '0.764554857984');
    eq(fromSI(MEASURES.bulkVolume.imperial.toSI, 'volume', 'imperial'), 27);
    eq(fromSI(toSI(d(1), 'bulkMass', 'imperial'), 'mass', 'imperial'), 2000);
  });
  it('bulk prices convert inversely so the same order costs the same in either system', () => {
    const perTonne = convertMeasure(d(45), 'perBulkMass', 'imperial', 'metric');
    expect(perTonne.toDecimalPlaces(4).toFixed()).toBe('49.604');
    expect(perTonne.times(convertMeasure(d('1.25'), 'bulkMass', 'imperial', 'metric')).toDecimalPlaces(10).toFixed()).toBe('56.25');
  });
});

describe('MT-11 Paint', () => {
  const base = { area: total(400), ceiling: null, coats: d(2), coverage: d(350), allowancePct: d(10), container: d(1), price: d(45), currency: 'USD' as const };
  it('guide fixture: 400 ft², 2 coats, 350 ft²/gal, 10% → 2.5143 gal, 3 containers, $135', () => {
    const r = ok(calculatePaint(base));
    expect(r.plan.planned.toDecimalPlaces(4).toFixed()).toBe('2.5143');
    eq(r.plan.packages, 3); eq(r.plan.purchased, 3); eq(r.cost, 135);
    expect(r.plan.surplus.toDecimalPlaces(2).toFixed()).toBe('0.49');
  });
  it('metric inputs for the same job give the same containers', () => {
    const coverageM2perL = d(350).times('0.09290304').div(LIQUID_TO_L.gal);
    const r = ok(calculatePaint({ ...base, area: { mode: 'total', totalArea: d(400).times('0.09290304'), areaUnit: 'm2' }, coverage: coverageM2perL, container: LIQUID_TO_L.gal }));
    eq(r.plan.packages, 3);
    expect(r.plan.planned.div(LIQUID_TO_L.gal).toDecimalPlaces(10).toFixed()).toBe('2.5142857143');
  });
  it('walls minus openings; ceiling added; missing price stays unknown', () => {
    const area: AreaInput = { mode: 'rooms', areaUnit: 'ft2', rooms: [{ label: 'W1', length: d(12), width: d(8), exclusions: [{ label: 'Door', length: d(3), width: d(7) }] }] };
    const r = ok(calculatePaint({ ...base, area, ceiling: d(100), price: null }));
    eq(r.netArea, 96 - 21 + 100); expect(r.cost).toBeNull();
  });
  it('rejects an opening larger than the wall, zero coverage and zero container', () => {
    const area: AreaInput = { mode: 'rooms', areaUnit: 'ft2', rooms: [{ label: 'W1', length: d(4), width: d(4), exclusions: [{ label: 'Big', length: d(5), width: d(5) }] }] };
    expect(errs(calculatePaint({ ...base, area }))[0]!.code).toBe('exclusion_too_large');
    expect(errs(calculatePaint({ ...base, coverage: d(0) }))[0]!.code).toBe('zero_coverage');
    expect(errs(calculatePaint({ ...base, container: d(0) }))[0]!.code).toBe('zero_package');
  });
});

describe('MT-12 Concrete, MT-14 Mulch, MT-15 Gravel (volume engine)', () => {
  const slab: VolumeInput = {
    source: { mode: 'dims', length: ft(10), width: ft(10), depth: inch(4) }, allowancePct: d(10), density: null,
    supply: { kind: 'bag', measure: 'volume', size: toSI(d('0.6'), 'volume', 'imperial') }, price: d('6.50'), currency: 'USD',
  };
  it('guide fixture: 10 × 10 ft × 4 in = 33.333 ft³; +10% = 36.667 ft³; 0.6 ft³ bags → 62', () => {
    const r = ok(calculateVolume(slab));
    expect(fromSI(r.netVolume, 'volume', 'imperial').toDecimalPlaces(3).toFixed()).toBe('33.333');
    expect(fromSI(r.plannedVolume, 'volume', 'imperial').toDecimalPlaces(3).toFixed()).toBe('36.667');
    eq(r.packages, 62); eq(r.cost, 403);
  });
  it('the same slab in metric gives the same bags', () => {
    const r = ok(calculateVolume({ ...slab, source: { mode: 'dims', length: d('3.048'), width: d('3.048'), depth: d('0.1016') }, supply: { kind: 'bag', measure: 'volume', size: toSI(d('0.6'), 'volume', 'imperial') } }));
    eq(r.packages, 62);
  });
  it('ready mix: rounds only to the entered increment; no increment → exact volume', () => {
    const yd = MEASURES.bulkVolume.imperial.toSI;
    const inc = ok(calculateVolume({ ...slab, supply: { kind: 'bulk', measure: 'volume', increment: toSI(d('0.25'), 'bulkVolume', 'imperial'), priceUnit: yd }, price: d(150) }));
    eq(inc.packages, 6); eq(fromSI(inc.purchased, 'bulkVolume', 'imperial'), '1.5'); eq(inc.cost, 225);
    const exact = ok(calculateVolume({ ...slab, supply: { kind: 'bulk', measure: 'volume', increment: null, priceUnit: yd }, price: null }));
    expect(exact.packages).toBeNull(); eq(exact.surplus, 0); expect(exact.cost).toBeNull();
  });
  it('mulch fixture: 120 ft² × 3 in = 30 ft³; 2 ft³ bags → 15 (exact, not rounded up)', () => {
    const r = ok(calculateVolume({ source: { mode: 'area', area: toSI(d(120), 'area', 'imperial'), depth: inch(3) }, allowancePct: d(0), density: null, supply: { kind: 'bag', measure: 'volume', size: toSI(d(2), 'volume', 'imperial') }, price: d('4.5'), currency: 'USD' }));
    eq(fromSI(r.netVolume, 'volume', 'imperial'), 30); eq(r.packages, 15); eq(r.surplus, 0); eq(r.cost, '67.5');
    expect(fromSI(r.netVolume, 'bulkVolume', 'imperial').toDecimalPlaces(4).toFixed()).toBe('1.1111');
  });
  it('gravel fixture: 100 ft² × 3 in = 25 ft³; 100 lb/ft³ → 2,500 lb; by weight needs a density', () => {
    const src = { mode: 'area' as const, area: toSI(d(100), 'area', 'imperial'), depth: inch(3) };
    const ton = MEASURES.bulkMass.imperial.toSI;
    const r = ok(calculateVolume({ source: src, allowancePct: d(0), density: toSI(d(100), 'density', 'imperial'), supply: { kind: 'bulk', measure: 'mass', increment: null, priceUnit: ton }, price: d(45), currency: 'USD' }));
    expect(fromSI(r.netMass!, 'mass', 'imperial').toDecimalPlaces(6).toFixed()).toBe('2500');
    expect(fromSI(r.purchased, 'bulkMass', 'imperial').toDecimalPlaces(6).toFixed()).toBe('1.25');
    eq(r.cost, '56.25');
    expect(errs(calculateVolume({ source: src, allowancePct: d(0), density: null, supply: { kind: 'bulk', measure: 'mass', increment: null, priceUnit: ton }, price: null, currency: 'USD' }))[0]!.code).toBe('density_required');
  });
  it('volume purchases need no density; zero depth gives zero bags', () => {
    const r = ok(calculateVolume({ source: { mode: 'area', area: d(10), depth: d(0) }, allowancePct: d(10), density: null, supply: { kind: 'bag', measure: 'volume', size: d('0.05') }, price: null, currency: 'USD' }));
    eq(r.packages, 0); expect(r.netMass).toBeNull();
  });
});

describe('MT-13 Drywall, MT-17 Insulation, MT-19 Grout, MT-20 Adhesive (area coverage)', () => {
  const run = (area: number, cov: number | string, price: number | null = null) =>
    ok(calculateAreaCoverage({ area: total(area), extraArea: null, allowancePct: d(10), coverage: d(cov), price: price === null ? null : d(price), currency: 'USD' }));
  it('drywall fixture: 320 ft² net, 10%, 4 × 8 ft sheets → 11', () => { const r = run(320, 32, 15); eq(r.plan.packages, 11); eq(r.cost, 165); });
  it('insulation fixture: 200 ft², 10%, 40 ft²/package → 6', () => { eq(run(200, 40).plan.packages, 6); });
  it('grout fixture: 180 ft², 10%, 60 ft²/bag → 4', () => { eq(run(180, 60).plan.packages, 4); });
  it('adhesive fixture: 180 ft², 10%, 50 ft²/bag → 4', () => { const r = run(180, 50); eq(r.plan.packages, 4); eq(r.plan.surplus, 2); expect(r.cost).toBeNull(); });
  it('ceiling area is added; zero coverage rejected; metric equals imperial', () => {
    eq(ok(calculateAreaCoverage({ area: total(100), extraArea: d(50), allowancePct: d(0), coverage: d(32), price: null, currency: 'USD' })).netArea, 150);
    expect(errs(calculateAreaCoverage({ area: total(100), extraArea: null, allowancePct: d(0), coverage: d(0), price: null, currency: 'USD' }))[0]!.code).toBe('zero_coverage');
    const m = ok(calculateAreaCoverage({ area: { mode: 'total', totalArea: d(320).times('0.09290304'), areaUnit: 'm2' }, extraArea: null, allowancePct: d(10), coverage: d(32).times('0.09290304'), price: null, currency: 'USD' }));
    eq(m.plan.packages, 11);
  });
});

describe('MT-16 Baseboard / trim', () => {
  it('guide fixture: 50 ft − 3 ft door = 47 ft; +10% = 51.7 ft; 8 ft stock → 7 pieces', () => {
    const r = ok(calculateLinear({ runs: [d(50)], exclusions: [d(3)], allowancePct: d(10), stockLength: d(8), price: d(12), currency: 'USD' }));
    eq(r.plan.net, 47); eq(r.plan.planned, '51.7'); eq(r.plan.packages, 7); eq(r.plan.surplus, '4.3'); eq(r.cost, 84);
  });
  it('rejects exclusions longer than the runs; flags runs longer than a stock piece', () => {
    expect(errs(calculateLinear({ runs: [d(5)], exclusions: [d(6)], allowancePct: d(0), stockLength: d(8), price: null, currency: 'USD' }))[0]!.code).toBe('exclusion_too_large');
    expect(ok(calculateLinear({ runs: [d(12), d(6)], exclusions: [], allowancePct: d(0), stockLength: d(8), price: null, currency: 'USD' })).longRuns).toEqual([0]);
  });
});

describe('MT-18 Deck boards', () => {
  const base = { across: inch(120), along: ft(12), boardWidth: inch('5.5'), gap: inch('0.25'), stockLength: ft(12), allowancePct: d(10), price: d(25), currency: 'USD' as const };
  it('guide fixture: 120 in, 5.5 in board, 0.25 in gap → 21 rows; 12 ft stock → 21 boards; +10% → 24', () => {
    const r = ok(calculateDeck(base));
    eq(r.rows, 21); eq(r.boardsPerRow, 1); eq(r.plan.net, 21); eq(r.plan.packages, 24); eq(r.cost, 600);
  });
  it('short stock: conservative boards per row, no offcut reuse', () => {
    const r = ok(calculateDeck({ ...base, along: ft(16), allowancePct: d(0) }));
    eq(r.boardsPerRow, 2); eq(r.plan.packages, 42);
  });
  it('metric equivalent gives the same count; zero deck gives zero boards', () => {
    eq(ok(calculateDeck({ ...base, across: d('3.048'), along: d('3.6576'), boardWidth: d('0.1397'), gap: d('0.00635'), stockLength: d('3.6576') })).plan.packages, 24);
    eq(ok(calculateDeck({ ...base, across: d(0) })).plan.packages, 0);
  });
});

describe('MT-07 contingency and labor (Lean V1.3)', () => {
  const sc = (price: number | null) => ({ id: 'A', label: 'A', net: d(220), allowancePct: d(0), coverage: d(20), price: price === null ? null : d(price), delivery: d(25), fees: d(0), taxRatePct: d(0) });
  it('guide fixture: $575 vs $600 budget leaves $25; with 10% contingency $632.50, over by $32.50', () => {
    const plain = ok(calculateBudget({ budget: d(600), taxable: MATERIAL, currency: 'USD', scenarios: [sc(50)] })).scenarios[0]!;
    eq(plain.plannedTotal, 575); eq(plain.remaining, 25);
    const c = ok(calculateBudget({ budget: d(600), taxable: MATERIAL, currency: 'USD', contingencyPct: d(10), scenarios: [sc(50)] })).scenarios[0]!;
    eq(c.contingencyBase, 575); eq(c.contingency, '57.5'); eq(c.plannedTotal, '632.5'); eq(c.remaining, '-32.5'); expect(c.status).toBe('over');
  });
  it('labor amount is added and optionally included in the contingency base', () => {
    const c = ok(calculateBudget({ budget: d(2000), taxable: MATERIAL, currency: 'USD', contingencyPct: d(10), labor: d(300), contingencyOnLabor: true, scenarios: [sc(50)] })).scenarios[0]!;
    eq(c.contingencyBase, 875); eq(c.contingency, '87.5'); eq(c.plannedTotal, '962.5');
  });
  it('unknown material price → incomplete planned total; contingency shown on the known base', () => {
    const c = ok(calculateBudget({ budget: d(600), taxable: MATERIAL, currency: 'USD', contingencyPct: d(10), scenarios: [sc(null)] })).scenarios[0]!;
    expect(c.plannedTotal).toBeNull(); expect(c.status).toBe('unknown'); eq(c.contingencyBase, 25); eq(c.knownPlanned, '27.5');
  });
});

describe('Registry, categories and routes (Lean V1.3 §02)', () => {
  it('20 tools with unique ids and slugs; existing V1.2 slugs preserved', () => {
    expect(TOOLS).toHaveLength(20);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(20);
    expect(toolById('MT-04').slug).toBe('flooring-box-calculator');
    expect(toolById('MT-18').slug).toBe('deck-boards');
  });
  it('every category has tools, every related link resolves, every tool has a page', () => {
    for (const c of CATEGORY_ORDER) expect(TOOLS.some((t) => t.category === c)).toBe(true);
    for (const t of TOOLS) {
      for (const r of t.related) expect(TOOLS.some((x) => x.id === r)).toBe(true);
      expect(existsSync(`src/pages/tools/${t.slug}.astro`), t.slug).toBe(true);
    }
  });
  it('search matches synonyms', () => {
    expect(matchTools('sheetrock').map((t) => t.id)).toEqual(['MT-13']);
    expect(matchTools('thinset').map((t) => t.id)).toEqual(['MT-20']);
    expect(matchTools('skirting').map((t) => t.id)).toEqual(['MT-16']);
    expect(matchTools('tile', 'flooring-tile').length).toBeGreaterThanOrEqual(3);
  });
});
