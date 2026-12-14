import { describe, it, expect } from 'vitest';
import { calculatePurchaseCheck, type PurchaseCheckInput } from '@/engines/verification/purchaseCheck';
import { calculatePackageComparison, type PackageOption } from '@/engines/pricing/packageComparison';
import { calculateTrueCost } from '@/engines/pricing/trueCost';
import { calculateFlooring } from '@/engines/quantity/flooring';
import { calculateOverbuy } from '@/engines/verification/overbuyShortage';
import { calculateSupplierQuotes, type Quote } from '@/engines/pricing/supplierQuotes';
import { calculateBudget, type BudgetScenario } from '@/engines/pricing/budget';
import { calculateWallpaper } from '@/engines/wallpaper/wallpaper';
import { calculateTile } from '@/engines/quantity/tile';
import { calculateReturn } from '@/engines/returns/returnSurplus';
import { planQuantity, costBreakdown, rankAscending } from '@/engines/common';
import { d, eq, ok, errs, MATERIAL } from './helpers';

describe('common rules (§03)', () => {
  it('exact multiples do not round up', () => {
    const p = planQuantity(d(200), d(10), d(20));
    eq(p.planned, 220); eq(p.packages, 11); eq(p.surplus, 0);
  });
  it('zero net returns zero packages even with a minimum', () => {
    eq(planQuantity(d(0), d(10), d(20), d(5)).packages, 0);
  });
  it('tax is rounded on the rounded taxable base', () => {
    const c = ok(costBreakdown({ quantity: d(3), unitPrice: d('3.335'), discount: d(0), delivery: d(0), fees: d(0), taxRatePct: d('7.25'), taxable: MATERIAL, currency: 'USD' }));
    eq(c.materialSubtotal, '10.01'); // 10.005 → 10.01
    eq(c.tax, '0.73'); // 10.01 × 0.0725 = 0.725725
  });
  it('zero tax rate is known even when taxable base is unknown', () => {
    const c = ok(costBreakdown({ quantity: d(1), unitPrice: d(10), discount: d(0), delivery: null, fees: d(0), taxRatePct: d(0), taxable: { material: true, delivery: true, fees: false }, currency: 'USD' }));
    eq(c.tax, 0); expect(c.missing).toEqual(['delivery']);
  });
  it('ties list every tied option', () => {
    const r = rankAscending([{ id: 'a', label: 'A', value: d(5) }, { id: 'b', label: 'B', value: d(5) }, { id: 'c', label: 'C', value: d(6) }]);
    expect(r!.winners).toEqual(['a', 'b']); expect(r!.tie).toBe(true);
  });
});

const pcBase: PurchaseCheckInput = {
  net: d(275), allowancePct: d(10), coverage: d(23), intendedCount: d(13), price: d(52), delivery: d(75),
  revisedDelivery: null, fees: d(0), taxRatePct: d(0), taxable: MATERIAL, budget: null,
  confirmations: { compatibility: true, coverageFromLabel: true, revisedDelivery: false }, currency: 'USD',
};

describe('MT-01 Purchase Check', () => {
  it('acceptance example', () => {
    const r = ok(calculatePurchaseCheck(pcBase));
    eq(r.planned, '302.5'); eq(r.intended.purchased, 299); eq(r.intended.shortage, '3.5');
    eq(r.requiredCount, 14); eq(r.additionalCount, 1); eq(r.revised.surplus, '19.5');
    eq(r.revised.cost.total, 803); expect(r.revised.deliveryAssumed).toBe(true);
    expect(r.revised.effectiveCost!.toDecimalPlaces(2).toFixed()).toBe('2.92');
    expect(r.status.level).toBe('red');
  });
  it('missing price permits quantity result but not total', () => {
    const r = ok(calculatePurchaseCheck({ ...pcBase, price: null }));
    eq(r.requiredCount, 14); expect(r.revised.cost.total).toBeNull(); expect(r.intended.cost.missing).toContain('material');
  });
  it('green means quantity satisfied only; amber for unknown costs', () => {
    const g = ok(calculatePurchaseCheck({ ...pcBase, intendedCount: d(14) }));
    expect(g.status.level).toBe('green'); expect(g.revised.changed).toBe(false);
    const a = ok(calculatePurchaseCheck({ ...pcBase, intendedCount: d(14), delivery: null }));
    expect(a.status.level).toBe('amber');
  });
  it('known budget breach is red', () => {
    const r = ok(calculatePurchaseCheck({ ...pcBase, intendedCount: d(14), budget: d(700) }));
    expect(r.status.level).toBe('red'); eq(r.budget!.intendedRemaining, -103);
  });
  it('rejects zero coverage and fractional count', () => {
    errs(calculatePurchaseCheck({ ...pcBase, coverage: d(0) }));
    errs(calculatePurchaseCheck({ ...pcBase, intendedCount: d('13.5') }));
  });
});

const opt = (id: string, coverage: number, price: number | null, delivery = 0, extra: Partial<PackageOption> = {}): PackageOption => ({
  id, label: id, coverage: d(coverage), price: price === null ? null : d(price), minimumCount: d(0),
  delivery: d(delivery), fees: d(0), taxRatePct: d(0), comparable: true, ...extra,
});

describe('MT-02 Package Comparison', () => {
  it('acceptance example', () => {
    const r = ok(calculatePackageComparison({ net: d(275), allowancePct: d(10), taxable: MATERIAL, currency: 'USD',
      options: [opt('A', 20, 48), opt('B', 23, 52, 75), opt('C', 30, 69)] }));
    eq(r.planned, '302.5');
    const [A, B, C] = r.options;
    eq(A!.packages, 16); eq(A!.cost.total, 768);
    eq(B!.packages, 14); eq(B!.cost.total, 803);
    eq(C!.packages, 11); eq(C!.cost.total, 759);
    expect(r.lowestTotal!.winners).toEqual(['C']);
    expect(r.leastSurplus!.winners).toEqual(['A']); eq(A!.surplus, '17.5');
    expect(r.fewestPackages!.winners).toEqual(['C']);
  });
  it('ties display all tied options; incomplete and unconfirmed are not ranked', () => {
    const r = ok(calculatePackageComparison({ net: d(100), allowancePct: d(0), taxable: MATERIAL, currency: 'USD',
      options: [opt('A', 10, 10), opt('B', 20, 20), opt('C', 25, null), opt('D', 50, 1, 0, { comparable: false })] }));
    expect(r.lowestTotal!.winners).toEqual(['A', 'B']); expect(r.lowestTotal!.tie).toBe(true);
    expect(r.excluded.map((e) => e.id)).toEqual(['C', 'D']);
    expect(r.leastSurplus!.ordered.map((o) => o.id)).not.toContain('D');
  });
  it('applies minimum package count', () => {
    const r = ok(calculatePackageComparison({ net: d(10), allowancePct: d(0), taxable: MATERIAL, currency: 'USD',
      options: [opt('A', 20, 1, 0, { minimumCount: d(3) }), opt('B', 20, 1)] }));
    eq(r.options[0]!.packages, 3); eq(r.options[1]!.packages, 1);
  });
  it('requires 2–10 options', () => {
    errs(calculatePackageComparison({ net: d(1), allowancePct: d(0), taxable: MATERIAL, currency: 'USD', options: [opt('A', 1, 1)] }));
  });
});

describe('MT-03 True Material Cost', () => {
  const base = { net: d(275), purchased: d(322), quantity: d(14), price: d(52), discount: d(0), delivery: d(75), fees: d(0), taxRatePct: d(8), taxable: MATERIAL, currency: 'USD' as const };
  it('acceptance example', () => {
    const r = ok(calculateTrueCost(base));
    eq(r.cost.materialSubtotal, 728); eq(r.cost.tax, '58.24'); eq(r.cost.total, '861.24');
    expect(r.effectiveProjectCost!.toDecimalPlaces(2).toFixed()).toBe('3.13');
  });
  it('unknown tax yields pre-tax subtotal only', () => {
    const r = ok(calculateTrueCost({ ...base, taxRatePct: null }));
    expect(r.cost.total).toBeNull(); eq(r.cost.preTaxSubtotal, 803); expect(r.effectiveProjectCost).toBeNull();
  });
  it('rejects discount above subtotal; zero net leaves effective cost undefined', () => {
    errs(calculateTrueCost({ ...base, discount: d(729) }));
    expect(ok(calculateTrueCost({ ...base, net: d(0) })).effectiveProjectCost).toBeNull();
  });
});

describe('MT-04 Flooring Box', () => {
  const rooms = [
    { label: 'R1', length: d(12), width: d(10), exclusions: [] },
    { label: 'R2', length: d(10), width: d(8), exclusions: [] },
  ];
  it('acceptance example (exact fit does not round up)', () => {
    const r = ok(calculateFlooring({ area: { mode: 'rooms', rooms, areaUnit: 'ft2' }, allowancePct: d(10), coverage: d(20), price: d(50), currency: 'USD' }));
    eq(r.plan.net, 200); eq(r.plan.planned, 220); eq(r.plan.packages, 11); eq(r.plan.purchased, 220); eq(r.plan.surplus, 0); eq(r.cost, 550);
  });
  it('metric rooms give the same boxes after exact conversion', () => {
    const m = [{ label: 'R', length: d('3.6576'), width: d('3.048'), exclusions: [] }]; // 12 × 10 ft
    const r = ok(calculateFlooring({ area: { mode: 'rooms', rooms: m, areaUnit: 'm2' }, allowancePct: d(0), coverage: d('1.858060800'), price: null, currency: 'USD' })); // 20 ft²
    eq(r.plan.packages, 6);
  });
  it('subtracts valid exclusions; rejects oversized exclusions and zero coverage', () => {
    const withEx = [{ label: 'R', length: d(12), width: d(10), exclusions: [{ label: 'island', length: d(4), width: d(2) }] }];
    eq(ok(calculateFlooring({ area: { mode: 'rooms', rooms: withEx, areaUnit: 'ft2' }, allowancePct: d(0), coverage: d(20), price: null, currency: 'USD' })).plan.net, 112);
    const big = [{ label: 'R', length: d(12), width: d(10), exclusions: [{ label: 'x', length: d(13), width: d(11) }] }];
    expect(errs(calculateFlooring({ area: { mode: 'rooms', rooms: big, areaUnit: 'ft2' }, allowancePct: d(0), coverage: d(20), price: null, currency: 'USD' }))[0]!.code).toBe('exclusion_too_large');
    const many = [{ label: 'R', length: d(10), width: d(10), exclusions: [{ label: 'a', length: d(10), width: d(6) }, { label: 'b', length: d(10), width: d(6) }] }];
    expect(errs(calculateFlooring({ area: { mode: 'rooms', rooms: many, areaUnit: 'ft2' }, allowancePct: d(0), coverage: d(20), price: null, currency: 'USD' }))[0]!.code).toBe('negative_net');
    errs(calculateFlooring({ area: { mode: 'total', totalArea: d(100), areaUnit: 'ft2' }, allowancePct: d(0), coverage: d(0), price: null, currency: 'USD' }));
  });
});

describe('MT-05 Overbuy / Shortage', () => {
  it('acceptance P=105', () => {
    const r = ok(calculateOverbuy({ net: d(100), allowancePct: d(10), purchase: { mode: 'coverage', purchased: d(105), coverage: null }, price: null, currency: 'USD' }));
    eq(r.netShortage, 0); eq(r.plannedShortage, 5); eq(r.excessBeyondNet, 5); eq(r.excessBeyondPlan, 0);
    expect(r.additionalForPlan).toBeNull();
  });
  it('acceptance P=120 and additional packages when coverage known', () => {
    eq(ok(calculateOverbuy({ net: d(100), allowancePct: d(10), purchase: { mode: 'coverage', purchased: d(120), coverage: null }, price: null, currency: 'USD' })).excessBeyondPlan, 10);
    const r = ok(calculateOverbuy({ net: d(100), allowancePct: d(10), purchase: { mode: 'packages', packageCount: d(5), coverage: d(21) }, price: d(40), currency: 'USD' }));
    eq(r.purchased, 105); eq(r.additionalForPlan, 1); eq(r.additionalCost, 40);
  });
});

const quote = (id: string, coverage: number, price: number | null, freight: number | null, extra: Partial<Quote> = {}): Quote => ({
  id, supplier: id, coverage: d(coverage), coverageUnit: 'ft2', packQuantity: d(1), unitPrice: price === null ? null : d(price),
  minimumOrder: d(0), discount: d(0), freight: freight === null ? null : d(freight), fees: d(0), taxRatePct: d(0),
  leadTime: '', returnTerms: '', comparable: true, ...extra,
});

describe('MT-06 Supplier Quote Comparison', () => {
  const base = { net: d(100), allowancePct: d(0), requirementUnit: 'ft2' as const, taxable: MATERIAL, currency: 'USD' as const };
  it('acceptance example', () => {
    const r = ok(calculateSupplierQuotes({ ...base, quotes: [quote('A', 10, 30, 50), quote('B', 20, 65, 0)] }));
    eq(r.quotes[0]!.cost.total, 350); eq(r.quotes[1]!.cost.total, 325);
    expect(r.definitive).toBe(true); expect(r.ranking!.winners).toEqual(['B']); eq(r.savings, 25);
  });
  it('unknown freight means no definitive winner', () => {
    const r = ok(calculateSupplierQuotes({ ...base, quotes: [quote('A', 10, 30, 50), quote('B', 20, 65, null)] }));
    expect(r.definitive).toBe(false);
  });
  it('unconfirmed comparability is excluded', () => {
    const r = ok(calculateSupplierQuotes({ ...base, quotes: [quote('A', 10, 30, 50), quote('B', 20, 65, 0, { comparable: false })] }));
    expect(r.quotes[1]!.state).toBe('unconfirmed'); expect(r.definitive).toBe(false);
  });
  it('normalizes units and order multiples', () => {
    const r = ok(calculateSupplierQuotes({ ...base, quotes: [quote('A', 1, 1, 0, { coverageUnit: 'yd2' }), quote('B', 10, 1, 0, { packQuantity: d(4) })] }));
    eq(r.quotes[0]!.units, 12); // 100 ft² / 9 ft² → 11.1 → 12
    eq(r.quotes[1]!.units, 12); // 10 rounded up to a multiple of 4
  });
});

const scen = (id: string, price: number | null): BudgetScenario => ({ id, label: id, net: d(200), allowancePct: d(10), coverage: d(20), price: price === null ? null : d(price), delivery: d(25), fees: d(0), taxRatePct: d(0) });

describe('MT-07 Budget Simulator', () => {
  it('acceptance example', () => {
    const r = ok(calculateBudget({ budget: d(600), taxable: MATERIAL, currency: 'USD', scenarios: [scen('A', 50), scen('B', 55)] }));
    eq(r.scenarios[0]!.cost.total, 575); eq(r.scenarios[0]!.remaining, 25); expect(r.scenarios[0]!.status).toBe('within');
    eq(r.scenarios[1]!.cost.total, 630); eq(r.scenarios[1]!.remaining, -30); expect(r.scenarios[1]!.status).toBe('over');
    eq(r.scenarios[1]!.deltaVsBaseline, 55);
  });
  it('zero budget valid; missing price blocks status', () => {
    const r = ok(calculateBudget({ budget: d(0), taxable: MATERIAL, currency: 'USD', scenarios: [scen('A', null)] }));
    expect(r.scenarios[0]!.status).toBe('unknown');
  });
});

describe('MT-08 Wallpaper Roll', () => {
  const base = { rollWidth: d(2), rollLength: d(30), trim: d('0.5'), match: 'straight' as const, repeat: d(2), pricePerRoll: null, currency: 'USD' as const };
  it('acceptance example', () => {
    const r = ok(calculateWallpaper({ ...base, walls: [{ label: 'W', width: d(12), height: d(8) }] }));
    eq(r.walls[0]!.strips, 6); eq(r.walls[0]!.cutLength, 10); eq(r.groups[0]!.stripsPerRoll, 3); eq(r.totalRolls, 2);
  });
  it('random match uses H + T', () => {
    eq(ok(calculateWallpaper({ ...base, match: 'random', repeat: null, walls: [{ label: 'W', width: d(12), height: d(8) }] })).walls[0]!.cutLength, '8.5');
  });
  it('unequal heights grouped conservatively', () => {
    const r = ok(calculateWallpaper({ ...base, walls: [{ label: 'a', width: d(12), height: d(8) }, { label: 'b', width: d(4), height: d(5) }] }));
    expect(r.groups.length).toBe(2); eq(r.totalRolls, 3); // 6 strips@10 → 2 rolls; 2 strips@6 → 1 roll (5 per roll)
  });
  it('cut longer than roll is infeasible, not zero rolls', () => {
    const r = ok(calculateWallpaper({ ...base, rollLength: d(9), walls: [{ label: 'W', width: d(12), height: d(8) }] }));
    expect(r.feasible).toBe(false); expect(r.totalRolls).toBeNull();
  });
  it('straight match requires repeat', () => {
    errs(calculateWallpaper({ ...base, repeat: null, walls: [{ label: 'W', width: d(12), height: d(8) }] }));
  });
});

describe('MT-09 Tile Quantity', () => {
  it('acceptance example', () => {
    const r = ok(calculateTile({ area: { mode: 'total', totalArea: d(180), areaUnit: 'ft2' }, allowancePct: d(10), box: { mode: 'coverage', coverage: d(8), tilesPerBox: null }, price: d(48), currency: 'USD' }));
    eq(r.plan.planned, 198); eq(r.plan.packages, 25); eq(r.plan.purchased, 200); eq(r.plan.surplus, 2); eq(r.cost, 1200);
    expect(r.approximate).toBe(false);
  });
  it('face-area fallback is approximate; zero tile dimension rejected', () => {
    const r = ok(calculateTile({ area: { mode: 'total', totalArea: d(100), areaUnit: 'ft2' }, allowancePct: d(0), box: { mode: 'tiles', tilesPerBox: d(8), tileLength: d(12), tileWidth: d(12), tileUnit: 'in' }, price: null, currency: 'USD' }));
    expect(r.approximate).toBe(true); eq(r.plan.coverage, 8); eq(r.plan.packages, 13); eq(r.tiles, 104);
    errs(calculateTile({ area: { mode: 'total', totalArea: d(100), areaUnit: 'ft2' }, allowancePct: d(0), box: { mode: 'tiles', tilesPerBox: d(8), tileLength: d(0), tileWidth: d(12), tileUnit: 'in' }, price: null, currency: 'USD' }));
  });
});

describe('MT-10 Return / Surplus', () => {
  const base = { remaining: d(5), coverage: d(20), price: d(50), returnCount: d(3), restockingPct: d(10), shipping: d(20), retained: null, policyConfirmed: true, currency: 'USD' as const };
  it('acceptance example', () => {
    const r = ok(calculateReturn(base));
    eq(r.gross, 150); eq(r.restockingFee, 15); eq(r.net, 115); eq(r.retained, 2); eq(r.retainedCoverage, 40);
    expect(r.estimateOnly).toBe(false);
  });
  it('return count 6 invalid; retained + returned cannot exceed remaining', () => {
    errs(calculateReturn({ ...base, returnCount: d(6) }));
    errs(calculateReturn({ ...base, retained: d(3) }));
  });
  it('unknown policy is estimate only; negative net shown as cost', () => {
    expect(ok(calculateReturn({ ...base, restockingPct: null })).estimateOnly).toBe(true);
    const r = ok(calculateReturn({ ...base, returnCount: d(1), shipping: d(60) }));
    eq(r.net, -15); expect(r.isNetCost).toBe(true);
  });
});

import { ENGINES } from '@/engines/registry';
import { TOOLS } from '@/config/tools';
describe('registry', () => {
  it('every tool has metadata, an engine, a version and valid related links', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
    for (const t of TOOLS) {
      expect(ENGINES[t.id].version).toMatch(/^\d+\.\d+\.\d+$/);
      for (const r of t.related) { expect(ids).toContain(r); expect(r).not.toBe(t.id); }
    }
  });
});
