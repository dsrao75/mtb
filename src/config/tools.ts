/**
 * Tool registry metadata (V1.2 §09, Lean V1.3 §02). Kept free of engine imports so that the
 * directory search island stays small. Engines are mapped by tool id in src/engines/registry.ts.
 * Existing tool IDs and URLs are unchanged; MT-11 to MT-20 use the routes proposed in Lean V1.3.
 */
export type CategoryId = 'flooring-tile' | 'paint-interiors' | 'construction' | 'landscaping' | 'wood-decking' | 'purchasing-cost';
export type ToolId =
  | 'MT-01' | 'MT-02' | 'MT-03' | 'MT-04' | 'MT-05' | 'MT-06' | 'MT-07' | 'MT-08' | 'MT-09' | 'MT-10'
  | 'MT-11' | 'MT-12' | 'MT-13' | 'MT-14' | 'MT-15' | 'MT-16' | 'MT-17' | 'MT-18' | 'MT-19' | 'MT-20';

export interface ToolMeta {
  id: ToolId;
  slug: string;
  name: string;
  /** Short task phrase used on cards ("Check an order before you buy"). */
  task: string;
  category: CategoryId;
  release: 'P0' | 'P1';
  /** Meta description: unique per tool for SEO. */
  description: string;
  /** Search words and synonyms for the static directory search. */
  keywords: string[];
  related: ToolId[];
}

export const TOOLS: ToolMeta[] = [
  {
    id: 'MT-01', slug: 'purchase-check', name: 'Purchase Check', category: 'purchasing-cost', release: 'P0',
    task: 'Check an intended order for shortage, surplus and missing costs before you buy.',
    description: 'Check a planned material order before you buy: find shortages, surplus, extra packages needed and the revised total, with unknown costs clearly flagged.',
    keywords: ['order check', 'shortage', 'boxes', 'verify purchase', 'how many boxes did I buy'],
    related: ['MT-04', 'MT-03', 'MT-05'],
  },
  {
    id: 'MT-02', slug: 'package-comparison', name: 'Package Comparison', category: 'purchasing-cost', release: 'P0',
    task: 'Compare package sizes and prices by the total you would actually pay.',
    description: 'Compare 2–10 package sizes for the same requirement. See packages needed, total paid, surplus and cost per unit, with separate rankings and honest ties.',
    keywords: ['compare boxes', 'package size', 'best value', 'cost per square foot'],
    related: ['MT-06', 'MT-03', 'MT-01'],
  },
  {
    id: 'MT-03', slug: 'true-material-cost', name: 'True Material Cost', category: 'purchasing-cost', release: 'P0',
    task: 'Add delivery, fees, discounts and tax to see the landed cost per unit.',
    description: 'Calculate the true landed cost of a material purchase: subtotal, discount, delivery, fees and tax, with effective cost per unit of your project.',
    keywords: ['landed cost', 'material cost', 'delivery', 'sales tax', 'cost per square foot'],
    related: ['MT-02', 'MT-07', 'MT-01'],
  },
  {
    id: 'MT-04', slug: 'flooring-box-calculator', name: 'Flooring Box Calculator', category: 'flooring-tile', release: 'P0',
    task: 'Measure rooms, add an allowance and get whole boxes of flooring.',
    description: 'Work out how many boxes of flooring to buy from room measurements, exclusions and an allowance. Shows planned requirement, boxes, purchased coverage and surplus.',
    keywords: ['flooring calculator', 'laminate', 'vinyl plank', 'hardwood', 'boxes of flooring', 'floor'],
    related: ['MT-01', 'MT-09', 'MT-16'],
  },
  {
    id: 'MT-05', slug: 'overbuy-shortage', name: 'Overbuy / Shortage', category: 'purchasing-cost', release: 'P0',
    task: 'See whether what you bought covers the net and the planned requirement.',
    description: 'Compare purchased coverage against your net and planned requirement. Separates shortage against net and plan, and excess beyond each — without assuming waste.',
    keywords: ['overbuy', 'shortage', 'surplus', 'did I buy enough'],
    related: ['MT-01', 'MT-10', 'MT-04'],
  },
  {
    id: 'MT-06', slug: 'supplier-quote-comparison', name: 'Supplier Quote Comparison', category: 'purchasing-cost', release: 'P1',
    task: 'Compare supplier quotes like-for-like, including freight and terms.',
    description: 'Compare 2–10 supplier quotes on the same specification. Normalizes units, applies minimum orders and pack multiples, and flags incomplete quotes before naming a winner.',
    keywords: ['supplier quote', 'compare quotes', 'freight', 'contractor pricing'],
    related: ['MT-02', 'MT-03', 'MT-07'],
  },
  {
    id: 'MT-07', slug: 'material-budget', name: 'Budget Simulator', category: 'purchasing-cost', release: 'P1',
    task: 'Test up to five what-if scenarios against your budget.',
    description: 'Explore up to five material purchase scenarios against a budget. See totals, remaining or over-budget amounts, and the change versus your baseline.',
    keywords: ['material budget', 'what if', 'scenario', 'renovation budget'],
    related: ['MT-03', 'MT-02', 'MT-06'],
  },
  {
    id: 'MT-08', slug: 'wallpaper-roll-calculator', name: 'Wallpaper Roll Calculator', category: 'paint-interiors', release: 'P1',
    task: 'Estimate strips, cut length and rolls for random or straight-match paper.',
    description: 'Estimate wallpaper rolls from wall sizes, roll width and length, trim and pattern repeat. Handles random and straight match and flags impossible cuts.',
    keywords: ['wallpaper calculator', 'rolls', 'pattern repeat', 'strips', 'wall covering'],
    related: ['MT-11', 'MT-13', 'MT-10'],
  },
  {
    id: 'MT-09', slug: 'tile-quantity', name: 'Tile Quantity Calculator', category: 'flooring-tile', release: 'P1',
    task: 'Turn floor or wall area into whole boxes of tile.',
    description: 'Calculate boxes of tile from area, allowance and the manufacturer coverage per box — or an approximate coverage from tile size and tiles per box.',
    keywords: ['tile calculator', 'boxes of tile', 'tile coverage', 'how much tile', 'backsplash'],
    related: ['MT-19', 'MT-20', 'MT-04'],
  },
  {
    id: 'MT-10', slug: 'material-return-surplus', name: 'Return / Surplus', category: 'purchasing-cost', release: 'P1',
    task: 'Estimate the refund for unopened surplus after fees and shipping.',
    description: 'Estimate the net refund for returning unopened surplus material after restocking fees and shipping, and what coverage you keep for repairs.',
    keywords: ['return material', 'restocking fee', 'surplus', 'refund'],
    related: ['MT-05', 'MT-01', 'MT-03'],
  },
  {
    id: 'MT-11', slug: 'paint', name: 'Paint Calculator', category: 'paint-interiors', release: 'P0',
    task: 'Turn wall area, coats and coverage into whole cans of paint.',
    description: 'Work out how much paint to buy from wall size, openings, coats and the coverage on the can. Shows gallons or litres planned, whole containers and surplus.',
    keywords: ['paint calculator', 'how much paint', 'gallons of paint', 'litres of paint', 'wall paint', 'primer', 'coats'],
    related: ['MT-13', 'MT-08', 'MT-16'],
  },
  {
    id: 'MT-12', slug: 'concrete', name: 'Concrete Calculator', category: 'construction', release: 'P0',
    task: 'Work out slab volume, bags of mix or a ready-mix order.',
    description: 'Calculate concrete volume for a slab from length, width and thickness, then bags of premix or a ready-mix order in cubic yards or cubic metres.',
    keywords: ['concrete calculator', 'cubic yards', 'bags of concrete', 'slab', 'ready mix', 'cement', 'patio'],
    related: ['MT-15', 'MT-17', 'MT-02'],
  },
  {
    id: 'MT-13', slug: 'drywall', name: 'Drywall Calculator', category: 'paint-interiors', release: 'P0',
    task: 'Turn wall and ceiling area into whole drywall sheets.',
    description: 'Estimate drywall sheets from wall and ceiling area, openings and sheet size. Area-based estimate with planned area, sheets and surplus.',
    keywords: ['drywall calculator', 'sheetrock', 'plasterboard', 'gypsum board', 'how many sheets', 'wallboard'],
    related: ['MT-11', 'MT-17', 'MT-16'],
  },
  {
    id: 'MT-14', slug: 'mulch', name: 'Mulch Calculator', category: 'landscaping', release: 'P0',
    task: 'Turn bed area and depth into bags or a bulk order of mulch.',
    description: 'Calculate mulch volume from bed area and depth, in cubic feet and cubic yards (or litres and cubic metres), and the bags or bulk order to buy.',
    keywords: ['mulch calculator', 'bark', 'wood chips', 'cubic yards of mulch', 'bags of mulch', 'garden bed'],
    related: ['MT-15', 'MT-02', 'MT-03'],
  },
  {
    id: 'MT-15', slug: 'gravel', name: 'Gravel Calculator', category: 'landscaping', release: 'P0',
    task: 'Turn area and depth into gravel volume, and weight from your supplier’s density.',
    description: 'Calculate gravel volume from area and depth. Convert to weight only with the bulk density your supplier gives, then round to bags or a bulk order.',
    keywords: ['gravel calculator', 'crushed stone', 'aggregate', 'tons of gravel', 'pea gravel', 'driveway', 'rock'],
    related: ['MT-14', 'MT-12', 'MT-06'],
  },
  {
    id: 'MT-16', slug: 'baseboard-trim', name: 'Baseboard / Trim Calculator', category: 'paint-interiors', release: 'P0',
    task: 'Add up wall runs, subtract doors and get whole pieces of trim.',
    description: 'Estimate baseboard, skirting or trim pieces from wall runs minus door openings, an allowance and the stock length. A length-only lower-bound estimate.',
    keywords: ['baseboard calculator', 'trim', 'skirting board', 'moulding', 'molding', 'linear feet', 'crown'],
    related: ['MT-04', 'MT-11', 'MT-13'],
  },
  {
    id: 'MT-17', slug: 'insulation', name: 'Insulation Calculator', category: 'construction', release: 'P0',
    task: 'Turn net area into packages of insulation using the coverage on the pack.',
    description: 'Estimate packages of batt, roll or board insulation from net area and the manufacturer coverage per package. Quantity only; no thermal or code claims.',
    keywords: ['insulation calculator', 'batts', 'rolls', 'r-value', 'attic', 'loft insulation', 'rigid board'],
    related: ['MT-13', 'MT-12', 'MT-02'],
  },
  {
    id: 'MT-18', slug: 'deck-boards', name: 'Deck Board Calculator', category: 'wood-decking', release: 'P0',
    task: 'Work out rows and boards for a rectangular deck.',
    description: 'Calculate deck board rows and boards from deck size, board width, gap and board length. Conservative count with no offcut reuse; no framing guidance.',
    keywords: ['deck calculator', 'decking boards', 'composite decking', 'how many deck boards', 'linear feet', 'patio deck'],
    related: ['MT-16', 'MT-12', 'MT-02'],
  },
  {
    id: 'MT-19', slug: 'grout', name: 'Grout Calculator', category: 'flooring-tile', release: 'P0',
    task: 'Turn tiled area into bags of grout using the product’s coverage.',
    description: 'Estimate bags of grout from tiled area and the manufacturer coverage for your tile size and joint. No invented densities or yields.',
    keywords: ['grout calculator', 'how much grout', 'bags of grout', 'tile joints', 'sanded grout'],
    related: ['MT-09', 'MT-20', 'MT-04'],
  },
  {
    id: 'MT-20', slug: 'tile-adhesive', name: 'Tile Adhesive Calculator', category: 'flooring-tile', release: 'P0',
    task: 'Turn tiled area into bags of thinset or adhesive.',
    description: 'Estimate bags of tile adhesive or thinset mortar from tiled area and the manufacturer coverage for your trowel and substrate.',
    keywords: ['tile adhesive calculator', 'thinset', 'mortar', 'how much thinset', 'trowel', 'tile glue'],
    related: ['MT-09', 'MT-19', 'MT-04'],
  },
];

export const CATEGORIES: Record<CategoryId, { label: string; blurb: string; members: string }> = {
  'flooring-tile': { label: 'Flooring & Tile', blurb: 'Boxes of flooring and tile, plus the grout and adhesive to lay them.', members: 'Tile / Flooring / Grout / Adhesive' },
  'paint-interiors': { label: 'Paint & Interiors', blurb: 'Paint, wallpaper, drywall and trim for walls and rooms.', members: 'Paint / Wallpaper / Drywall / Trim' },
  construction: { label: 'Construction', blurb: 'Concrete volumes and insulation packages.', members: 'Concrete / Insulation' },
  landscaping: { label: 'Landscaping', blurb: 'Mulch and gravel by volume, bag or bulk order.', members: 'Mulch / Gravel' },
  'wood-decking': { label: 'Wood & Decking', blurb: 'Deck boards for rectangular decks.', members: 'Deck boards' },
  'purchasing-cost': { label: 'Purchasing & Cost', blurb: 'Check an order, compare packages and quotes, plan a budget and estimate returns.', members: 'Check / Compare / Budget / Returns' },
};

export const CATEGORY_ORDER: CategoryId[] = ['flooring-tile', 'paint-interiors', 'construction', 'landscaping', 'wood-decking', 'purchasing-cost'];
export const categoryPath = (c: CategoryId): string => `/categories/${c}/`;

export const toolById = (id: ToolId): ToolMeta => TOOLS.find((t) => t.id === id)!;
export const toolBySlug = (slug: string): ToolMeta | undefined => TOOLS.find((t) => t.slug === slug);
export const toolPath = (t: ToolMeta): string => `/tools/${t.slug}/`;
