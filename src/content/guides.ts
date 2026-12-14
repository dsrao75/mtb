import type { ToolId } from '@/config/tools';

export interface Guide {
  slug: string;
  title: string;
  summary: string;
  updated: string;
  readMinutes: number;
  sections: { heading: string; paragraphs: string[]; bullets?: string[] }[];
  formula: { label: string; expr: string }[];
  example: { title: string; steps: string[] };
  limitations: string[];
  related: ToolId[];
}

/** Original MaterialToolbox explanatory content (V1.2 §17: no thin or duplicated pages). */
export const GUIDES: Guide[] = [
  {
    slug: 'net-planned-purchased',
    title: 'Net, planned and purchased: reading a material estimate',
    summary: 'Five numbers sit behind every order. Keeping them apart is the easiest way to avoid running short — or paying for boxes you never open.',
    updated: '2026-12-14',
    readMinutes: 4,
    sections: [
      { heading: 'Why one number is never enough', paragraphs: [
        'A single “you need 14 boxes” hides the decisions that produced it: how much area you measured, how much extra you chose to plan for, and how the result was rounded. When any of those is wrong, the box count is wrong — and you can’t tell why.',
        'MaterialToolbox therefore shows each step separately, so you can check the one you’re unsure of.',
      ] },
      { heading: 'The five numbers', paragraphs: ['Every quantity result is built from the same chain:'], bullets: [
        'Net requirement (N): the area the material will actually cover, after deducting islands, built-ins or anything you will not cover.',
        'Allowance (a): extra you choose to plan for cuts, pattern matching and breakage, expressed as a percentage. It is a planning choice, not measured waste.',
        'Planned requirement (R): net plus allowance — what your order should cover.',
        'Whole packages (Q): the planned requirement divided by the coverage printed on one package, rounded up. An exact fit is not rounded up.',
        'Purchased coverage (P) and surplus: what those packages cover in total, and how much exceeds the plan.',
      ] },
      { heading: 'Unknown is not zero', paragraphs: [
        'Costs follow the same discipline. Delivery, other fees and tax stay marked “unknown” until you enter them — enter 0 when there truly is none. A total built on unknowns is labeled incomplete rather than quietly understated.',
      ] },
    ],
    formula: [
      { label: 'Planned requirement', expr: 'R = N × (1 + a)' },
      { label: 'Whole packages', expr: 'Q = ceil(R ÷ C)' },
      { label: 'Purchased coverage', expr: 'P = Q × C' },
      { label: 'Surplus', expr: 'P − R' },
    ],
    example: { title: '275 ft² floor, 10% allowance, 23 ft² per box', steps: ['R = 275 × 1.10 = 302.5 ft².', 'Q = ceil(302.5 ÷ 23) = ceil(13.15) = 14 boxes.', 'P = 14 × 23 = 322 ft².', 'Surplus = 322 − 302.5 = 19.5 ft².'] },
    limitations: ['Allowance percentages are a starting point; your installer’s method and the room shape change real waste.', 'Coverage must come from the manufacturer’s label for the exact product.'],
    related: ['MT-01', 'MT-04', 'MT-05'],
  },
  {
    slug: 'choosing-an-allowance',
    title: 'How to choose an allowance for flooring and tile',
    summary: 'Too little and you’re short mid-job; too much and money sits in the garage. How to pick a sensible starting allowance — and when to raise it.',
    updated: '2026-12-14',
    readMinutes: 5,
    sections: [
      { heading: 'What the allowance is for', paragraphs: [
        'Cuts at walls and doorways, pattern alignment, the odd broken piece, and a few spares for future repairs. The allowance covers all of these as one planned percentage on top of your net area.',
      ] },
      { heading: 'Factors that push it up', paragraphs: ['Consider a higher allowance when several of these apply:'], bullets: [
        'Diagonal, herringbone or other patterned layouts produce more offcuts than straight lay.',
        'Small or irregular rooms have a high ratio of edge cuts to open floor.',
        'Large-format tiles and long planks lose more per cut.',
        'Fragile or natural materials can arrive with more breakage.',
        'You want spare boxes from the same batch for future repairs.',
      ] },
      { heading: 'Check it against the manufacturer', paragraphs: [
        'Many manufacturers and installers publish their own recommendation for a product and pattern. Use that when you have it. MaterialToolbox keeps the allowance editable precisely because there is no single right number.',
        'After installation, MaterialToolbox never assumes your allowance was “wasted”. Unused allowance may simply be spare material — and unopened boxes may be returnable.',
      ] },
    ],
    formula: [{ label: 'Allowance in area', expr: 'R − N = N × a' }, { label: 'Planned requirement', expr: 'R = N × (1 + a)' }],
    example: { title: '180 ft² bathroom floor, comparing 10% and 15%', steps: ['At 10%: R = 198 ft²; with 8 ft² boxes, ceil(24.75) = 25 boxes.', 'At 15%: R = 207 ft²; ceil(25.875) = 26 boxes.', 'The extra 5% costs one more box — compare that with the cost of a mid-job shortage.'] },
    limitations: ['No allowance figure can guarantee you won’t run short.', 'Batch, shade and caliber differences between orders are not something a calculator can check.'],
    related: ['MT-04', 'MT-09', 'MT-05'],
  },
  {
    slug: 'comparing-quotes',
    title: 'Comparing supplier quotes like-for-like',
    summary: 'The cheapest unit price is often not the cheapest order. How to normalize quotes, spot missing charges and compare totals fairly.',
    updated: '2026-12-14',
    readMinutes: 5,
    sections: [
      { heading: 'Same specification first', paragraphs: [
        'A quote is only comparable if it is for the same thing: grade, size, finish, thickness and product line. If one supplier quotes a different grade, decide consciously whether you accept it before comparing price.',
      ] },
      { heading: 'Normalize the units', paragraphs: [
        'Suppliers quote per box, per square metre, per square yard or per piece, often with minimum orders or pack multiples. Convert everything to the units your requirement uses, then work out how many units each supplier would actually make you buy.',
      ] },
      { heading: 'Total, not sticker price', paragraphs: ['Compare what you would pay in full:'], bullets: [
        'Material for the whole units you must buy (including minimums and pack multiples).',
        'Minus any discount.',
        'Plus freight or delivery, other fees and tax.',
        'Then look separately at lead time and return terms — they matter, but they are not money.',
      ] },
      { heading: 'Incomplete quotes have no winner', paragraphs: [
        'If one quote is missing freight or tax, you can’t say it is cheaper — or more expensive. MaterialToolbox won’t name a definitive winner until every comparable quote is complete.',
      ] },
    ],
    formula: [{ label: 'Units to order', expr: 'max(minimum, ceil(R ÷ coverage)), rounded up to the pack multiple' }, { label: 'Quote total', expr: 'units × price − discount + freight + fees + tax' }],
    example: { title: '100 ft² needed', steps: ['Supplier A: 10 ft² units at $30 → 10 units = $300 + $50 freight = $350.', 'Supplier B: 20 ft² units at $65 → 5 units = $325, free freight.', 'B is $25 cheaper — but only once both quotes are complete and for the same specification.'] },
    limitations: ['Uses only the figures you enter; it does not contact suppliers or verify prices.', 'No supplier is endorsed or recommended.'],
    related: ['MT-06', 'MT-02', 'MT-03'],
  },
  {
    slug: 'wallpaper-pattern-repeat',
    title: 'Wallpaper pattern repeat and cut length, explained',
    summary: 'Why a straight-match paper can need more rolls than a random-match one of the same size — and how to read the repeat on the label.',
    updated: '2026-12-14',
    readMinutes: 4,
    sections: [
      { heading: 'Strips, not square feet', paragraphs: [
        'Wallpaper is hung in vertical strips the width of the roll. Dividing wall area by roll area underestimates, because every strip must be cut to full height and the leftover piece of a roll is often too short to use.',
      ] },
      { heading: 'Random vs straight match', paragraphs: [
        'With random (free) match, each strip only needs to cover the wall height plus trim. With straight match, the pattern must line up across strips, so each cut is rounded up to a whole number of pattern repeats.',
      ] },
      { heading: 'When a cut can’t fit', paragraphs: [
        'If a single cut is longer than the roll, no number of rolls will work. MaterialToolbox reports this as infeasible instead of showing zero rolls.',
      ] },
    ],
    formula: [{ label: 'Strips per wall', expr: 'ceil(width ÷ roll width)' }, { label: 'Cut length (straight)', expr: 'ceil((height + trim) ÷ repeat) × repeat' }, { label: 'Rolls', expr: 'ceil(strips ÷ floor(roll length ÷ cut length))' }],
    example: { title: 'Wall 12 × 8 ft, roll 2 × 30 ft, 0.5 ft trim, 2 ft repeat', steps: ['Strips = ceil(12 ÷ 2) = 6.', 'Cut = ceil(8.5 ÷ 2) × 2 = 10 ft.', 'Strips per roll = floor(30 ÷ 10) = 3.', 'Rolls = ceil(6 ÷ 3) = 2.'] },
    limitations: ['Half-drop and other offset matches are not modeled.', 'Doors and windows are not deducted, which keeps the estimate conservative.', 'Always follow the manufacturer’s hanging instructions.'],
    related: ['MT-08', 'MT-03', 'MT-10'],
  },
];
