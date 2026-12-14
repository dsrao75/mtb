/**
 * Engine registry (V1.2 §09): maps tool id → engine function and version.
 * Metadata (slug, name, related tools) lives in src/config/tools.ts; form
 * schemas live beside each tool component. Kept separate so pages that only
 * need metadata do not bundle every engine.
 */
import type { ToolId } from '@/config/tools';
import { calculatePurchaseCheck, PURCHASE_CHECK_ENGINE_VERSION } from './verification/purchaseCheck';
import { calculatePackageComparison, PACKAGE_COMPARISON_ENGINE_VERSION } from './pricing/packageComparison';
import { calculateTrueCost, TRUE_COST_ENGINE_VERSION } from './pricing/trueCost';
import { calculateFlooring, FLOORING_ENGINE_VERSION } from './quantity/flooring';
import { calculateOverbuy, OVERBUY_ENGINE_VERSION } from './verification/overbuyShortage';
import { calculateSupplierQuotes, SUPPLIER_QUOTES_ENGINE_VERSION } from './pricing/supplierQuotes';
import { calculateBudget, BUDGET_ENGINE_VERSION } from './pricing/budget';
import { calculateWallpaper, WALLPAPER_ENGINE_VERSION } from './wallpaper/wallpaper';
import { calculateTile, TILE_ENGINE_VERSION } from './quantity/tile';
import { calculateReturn, RETURNS_ENGINE_VERSION } from './returns/returnSurplus';
import { calculatePaint, PAINT_ENGINE_VERSION } from './materials/paint';
import { calculateVolume, VOLUME_ENGINE_VERSION } from './materials/volume';
import { calculateAreaCoverage, AREA_COVERAGE_ENGINE_VERSION } from './materials/areaCoverage';
import { calculateLinear, LINEAR_ENGINE_VERSION } from './materials/linear';
import { calculateDeck, DECK_ENGINE_VERSION } from './materials/deck';

export const ENGINES = {
  'MT-01': { calculate: calculatePurchaseCheck, version: PURCHASE_CHECK_ENGINE_VERSION },
  'MT-02': { calculate: calculatePackageComparison, version: PACKAGE_COMPARISON_ENGINE_VERSION },
  'MT-03': { calculate: calculateTrueCost, version: TRUE_COST_ENGINE_VERSION },
  'MT-04': { calculate: calculateFlooring, version: FLOORING_ENGINE_VERSION },
  'MT-05': { calculate: calculateOverbuy, version: OVERBUY_ENGINE_VERSION },
  'MT-06': { calculate: calculateSupplierQuotes, version: SUPPLIER_QUOTES_ENGINE_VERSION },
  'MT-07': { calculate: calculateBudget, version: BUDGET_ENGINE_VERSION },
  'MT-08': { calculate: calculateWallpaper, version: WALLPAPER_ENGINE_VERSION },
  'MT-09': { calculate: calculateTile, version: TILE_ENGINE_VERSION },
  'MT-10': { calculate: calculateReturn, version: RETURNS_ENGINE_VERSION },
  'MT-11': { calculate: calculatePaint, version: PAINT_ENGINE_VERSION },
  'MT-12': { calculate: calculateVolume, version: VOLUME_ENGINE_VERSION },
  'MT-13': { calculate: calculateAreaCoverage, version: AREA_COVERAGE_ENGINE_VERSION },
  'MT-14': { calculate: calculateVolume, version: VOLUME_ENGINE_VERSION },
  'MT-15': { calculate: calculateVolume, version: VOLUME_ENGINE_VERSION },
  'MT-16': { calculate: calculateLinear, version: LINEAR_ENGINE_VERSION },
  'MT-17': { calculate: calculateAreaCoverage, version: AREA_COVERAGE_ENGINE_VERSION },
  'MT-18': { calculate: calculateDeck, version: DECK_ENGINE_VERSION },
  'MT-19': { calculate: calculateAreaCoverage, version: AREA_COVERAGE_ENGINE_VERSION },
  'MT-20': { calculate: calculateAreaCoverage, version: AREA_COVERAGE_ENGINE_VERSION },
} as const satisfies Record<ToolId, { calculate: (input: never) => unknown; version: string }>;
