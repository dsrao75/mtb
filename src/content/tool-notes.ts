import type { CategoryId, ToolId } from '@/config/tools';

/**
 * Guide text shown under each calculator: how to get the inputs right, common sizes
 * (or what each figure means) and questions people ask. Sizes are for orientation only:
 * they are never filled into a calculator, and every page points back to the label.
 */
export interface ToolNotes {
  heading: string;
  paragraphs: string[];
  table: { title: string; head: [string, string]; rows: [string, string][]; note?: string };
  faq: { q: string; a: string }[];
  /** Slug of the most useful guide. */
  guide: string;
}

export const TOOL_NOTES: Record<ToolId, ToolNotes> = {
  'MT-01': {
    heading: 'Checking an order before you pay',
    paragraphs: [
      'The best moment to find a missing box is before the order is placed. Have two things in front of you: the net area the job really covers, and the order you are about to confirm. Type the coverage from the box label rather than from a web listing, because the same product line can be packed differently in different sizes and thicknesses.',
      'Look at the shortage first, then at the revised total. If you are short by a small amount, adding one package is usually simpler than trying to stretch the material. If the surplus is large, check whether the area already includes an allowance. Adding the allowance twice is one of the most common reasons for over-ordering.',
      'Delivery deserves its own check. A larger order can cross a weight or pallet limit, so the tool keeps the old delivery charge but flags it until you confirm it for the new quantity.',
    ],
    table: { title: 'What each figure tells you', head: ['Figure', 'What to do with it'], rows: [
      ['Shortage', 'Add at least this much coverage before ordering'],
      ['Packages needed', 'The whole-package count that covers the plan'],
      ['Surplus over plan', 'Spare material beyond your allowance; useful for repairs or possibly returnable'],
      ['Effective cost', 'Total paid divided by the area you actually cover; good for comparing jobs'],
    ] },
    faq: [
      { q: 'Should I enter the area with or without waste?', a: 'Without. Enter the net area and put the extra in the allowance box. If your supplier or installer gave you a figure that already includes waste, set the allowance to 0.' },
      { q: 'Why does it say I am short when my boxes cover the room?', a: 'Your boxes may cover the net area but not the allowance on top. The tool compares your order with the planned amount, because cuts and damaged pieces use material too.' },
      { q: 'What if I do not know the delivery charge yet?', a: 'Leave it blank. It is shown as unknown and the total is marked incomplete. Enter 0 only when delivery really is free.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-02': {
    heading: 'Comparing package sizes fairly',
    paragraphs: [
      'A lower price per box says little on its own. What matters is how many whole boxes your job needs and what the full order costs. A big box with a good unit price can still lose if the last one is mostly surplus, and a small box can win simply because it fits your quantity more closely.',
      'Start with one requirement and keep it the same for every option. Then enter each package exactly as sold: coverage, price, any minimum order and its own delivery charge. Tick “same specification” only when thickness, grade and finish really match, since a cheaper and thinner product is a different choice rather than a better price.',
      'The results name three winners separately: lowest total, least surplus and fewest packages. They are often different options. Pick the one that matters for your job, for example fewer packages when everything has to be carried upstairs.',
    ],
    table: { title: 'Same 302.5 ft² plan, three box sizes', head: ['Box', 'Result'], rows: [
      ['20 ft² at $48', '16 boxes, $768, 17.5 ft² surplus'],
      ['23 ft² at $52, plus $75 delivery', '14 boxes, $803, 19.5 ft² surplus'],
      ['30 ft² at $69', '11 boxes, $759, 27.5 ft² surplus'],
    ], note: 'Made-up prices to show the method. Enter your own.' },
    faq: [
      { q: 'Is the biggest package always the best value?', a: 'No. Bigger packages round up in bigger steps, so the final one can leave a lot unused. Compare the total for your quantity instead of the price per unit on the shelf.' },
      { q: 'Can I mix two package sizes in one order?', a: 'Not in this tool. Each option is worked out on its own. If a supplier sells both sizes, compare them as two options and check any mixed order by hand.' },
      { q: 'Why is one of my options not ranked?', a: 'Either a cost is still unknown or you have not confirmed that it matches the specification. Ranking it anyway could name a winner that is not one.' },
    ],
    guide: 'comparing-quotes',
  },
  'MT-03': {
    heading: 'From shelf price to landed cost',
    paragraphs: [
      'Landed cost is what you have paid by the time the material is at your door: the goods, less any discount, plus delivery, fees and tax. Two stores with the same shelf price can differ by a noticeable amount once those are added, particularly on heavy goods with small order values.',
      'Work from a written quote or the checkout page and copy each line into its own box. Tax is the line people most often get wrong, because places differ on whether delivery and fees are taxed. Choose what the rate applies to instead of adding a percentage to the whole order out of habit.',
      'The figure to remember is the effective project cost. It divides the total by the area you will cover, not by the area you bought, so the cost of surplus material and delivery is included.',
    ],
    table: { title: 'Lines to look for on a quote', head: ['Line', 'Question to ask'], rows: [
      ['Discount', 'Is it off the material only, and does it need a minimum order?'],
      ['Delivery', 'Is it curbside, or does it include unloading?'],
      ['Other fees', 'Pallet, fuel, cutting, tinting or card charges?'],
      ['Tax', 'What rate, and is delivery taxed?'],
    ] },
    faq: [
      { q: 'Should I include tools and underlayment?', a: 'Only if you want them in the cost per unit. Add them under fees and do the same for every product you compare, so the comparison stays fair.' },
      { q: 'What happens if I leave tax blank?', a: 'You get a pre-tax subtotal that is labeled as such. The tool does not guess a rate and does not treat a blank as zero.' },
      { q: 'Why is my cost per square foot higher than the label?', a: 'The label divides the price by everything in the box. Your real cost also carries delivery, fees, tax and the extra material you had to buy, spread over the area you cover.' },
    ],
    guide: 'comparing-quotes',
  },
  'MT-04': {
    heading: 'Measuring a floor for boxes',
    paragraphs: [
      'Measure each room at its longest and widest points, wall to wall, and write the numbers down as you go. Walls are rarely perfectly parallel, so take each measurement in two places and use the larger one. Add closets as separate small rooms.',
      'For an L-shaped room, draw it, split it into two rectangles and enter each as its own room. Subtract only what the floor will not go under, such as a fixed kitchen island. Furniture and appliances that will be moved back do not count as exclusions.',
      'The allowance covers cut ends, damaged planks and a few spares. Straight layouts in simple rooms need less than diagonal or herringbone layouts, and long planks in a narrow hall waste more than the same planks in a large room. Check whether the manufacturer recommends a figure for your product.',
    ],
    table: { title: 'Common ways flooring is packed', head: ['Type', 'What to check on the box'], rows: [
      ['Laminate and vinyl plank', 'Square feet per box, often in the high teens to high twenties'],
      ['Engineered or solid wood', 'Square feet per box; boxes may hold mixed lengths'],
      ['Carpet tile', 'Tiles per box and the size of one tile'],
      ['Metric packs', 'Square metres per pack; switch the units to metres'],
    ], note: 'Pack sizes vary by product, even within one brand. Use the number printed on your box.' },
    faq: [
      { q: 'How many extra boxes should I keep?', a: 'Many people keep at least one unopened box, because a later production run may not match in color. Whether you need more depends on how long you expect to keep the floor.' },
      { q: 'Do I subtract the area under kitchen cabinets?', a: 'Only if the floor will not run under them. Enter each fixed run of cabinets as an exclusion and confirm that the exclusions do not overlap.' },
      { q: 'Why is an exact fit not rounded up?', a: 'If the plan is exactly 11 boxes, 11 boxes cover it, allowance included. Adding another would be a choice to hold more spares, so the tool leaves that to you.' },
    ],
    guide: 'choosing-an-allowance',
  },
  'MT-05': {
    heading: 'After the delivery: is it enough?',
    paragraphs: [
      'This check is for material you already have. Count the packages yourself instead of relying on the delivery note, and leave out anything damaged, opened by mistake or from the wrong batch. Then enter the total coverage, or the count and the coverage per package.',
      'The result answers two separate questions. The first is whether you can cover the net area at all. The second is whether you still have the allowance you planned for cuts and breakage. Being above the net but below the plan is a warning, not a failure: the job may finish, but there is little room for mistakes.',
      'If you are short against the net area, order more before work starts, and ask for the same batch or dye lot. If you hold more than the plan, find out the return deadline now, while the boxes are still sealed.',
    ],
    table: { title: 'Reading the result', head: ['What you have', 'What it means'], rows: [
      ['Less than net', 'Not enough to cover the area, even with no waste'],
      ['Between net and plan', 'Covers the area, with less spare than you planned'],
      ['Equal to the plan', 'Net area and full allowance are covered'],
      ['More than the plan', 'Surplus you could keep for repairs or try to return'],
    ] },
    faq: [
      { q: 'Does surplus mean I wasted money?', a: 'Not necessarily. Some of it may be rounding to whole packages, and a sealed box can be kept for repairs. The tool shows the amount and leaves the judgment to you.' },
      { q: 'Can I use this halfway through a job?', a: 'Yes. Enter the area still to be covered as the net area and only the unused material as purchased.' },
      { q: 'Why are extra packages not shown?', a: 'The tool needs the coverage of one package to turn a shortage into a count. Add it and the number of packages appears.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-06': {
    heading: 'Getting quotes you can compare',
    paragraphs: [
      'Quotes are hard to compare because suppliers write them differently. One prices by the square metre, another by the box, and a third leaves freight “to be confirmed”. Send every supplier the same short request: product, grade, thickness, finish, net quantity, delivery address and the date you need it.',
      'Enter each quote as it was written, including its own unit. The tool converts coverage to your unit, applies the minimum order and the pack multiple, and only then works out the total. A minimum order often changes the winner on small jobs.',
      'No supplier is named the lowest until every cost is known and you have confirmed the specification matches. If one freight figure is missing, ask for it before deciding. Lead time and return terms are listed beside the totals because a cheap quote that arrives late can cost more than it saves.',
    ],
    table: { title: 'Ask every supplier for these', head: ['Detail', 'Why it matters'], rows: [
      ['Coverage per unit', 'Needed to turn a price into a job cost'],
      ['Minimum order and multiple', 'You may have to buy more than you need'],
      ['Freight and fees', 'The most common missing cost'],
      ['Quote expiry date', 'An expired price is no longer an offer'],
      ['Return terms', 'Decides whether surplus has any value'],
    ] },
    faq: [
      { q: 'How many quotes should I get?', a: 'Two or three complete quotes for the same specification tell you more than six partial ones. The time is better spent filling in missing costs.' },
      { q: 'One quote is in square metres. Do I need to convert it?', a: 'No. Choose that unit for the quote and the tool converts it to the unit of your requirement using exact definitions.' },
      { q: 'Are my suppliers’ prices shared with anyone?', a: 'No. What you type is worked out in your browser and is not sent to us or to other suppliers.' },
    ],
    guide: 'comparing-quotes',
  },
  'MT-07': {
    heading: 'Using scenarios to stay on budget',
    paragraphs: [
      'A scenario is one complete way of buying the material: a product, its coverage, its price and its delivery. Make the first scenario the one you expect to choose. It becomes the baseline, and every other scenario shows how much more or less it costs.',
      'Change one thing at a time. If you switch product and supplier together, you will see a different total without knowing which change caused it. Copying your baseline and editing a single field gives a clear answer.',
      'Contingency is money set aside for surprises, while allowance is extra material for cuts. They do different jobs, so avoid hiding one inside the other. If a scenario goes over budget, look at price, delivery or product before you reduce the quantity: a shortage in the middle of a job usually costs more than the saving.',
    ],
    table: { title: 'Allowance, contingency and labor', head: ['Item', 'What it covers'], rows: [
      ['Allowance', 'Extra material for cuts, breakage and spares'],
      ['Contingency', 'Extra money for costs you cannot name yet'],
      ['Labor amount', 'One figure from your installer’s quote'],
      ['Remaining', 'Budget minus the planned total; negative means over budget'],
    ] },
    faq: [
      { q: 'How much contingency should I set?', a: 'There is no single right figure. Projects in older buildings, or with hidden conditions, tend to need more. Ask your contractor what usually goes wrong on similar jobs and choose a percentage you can explain.' },
      { q: 'Does the tool know local labor rates?', a: 'No. Enter the amount you were quoted. Rates vary too much by area and trade for a built-in figure to be useful.' },
      { q: 'Why does one scenario have no status?', a: 'One of its costs is missing. Saying “within budget” with an unknown cost could be wrong, so the status waits until the number is there.' },
    ],
    guide: 'comparing-quotes',
  },
  'MT-08': {
    heading: 'Measuring walls for wallpaper',
    paragraphs: [
      'Wallpaper is bought by the strip, not by the square foot, which is why area alone gives a poor estimate. Measure the full width of each wall and its tallest height. Small windows and doors are not deducted, because a strip still has to pass above or below them and the cut-out is rarely reusable.',
      'Read four things from the roll label: width, length, match type and vertical repeat. The repeat is the distance before the pattern starts again. With a straight match, every strip is cut to a whole number of repeats, so a large repeat can add a surprising amount to each one.',
      'Buy all your rolls together and check that the batch number is the same on each. If a wall height leaves only just enough for another strip per roll, measure it again. A small error there changes the number of rolls for the whole room.',
    ],
    table: { title: 'Common roll sizes', head: ['Roll', 'Approximate size'], rows: [
      ['Metric or European roll', '0.53 m × 10.05 m (about 21 in × 33 ft)'],
      ['US double roll, narrow', '20.5 in × 33 ft'],
      ['US double roll, wide', '27 in × 27 ft'],
      ['Mural or commercial', 'Varies; ask for the width and drop'],
    ], note: 'Some stores price a “single roll” but ship double rolls. Check which length the price is for.' },
    faq: [
      { q: 'What does random match mean?', a: 'The pattern does not need to line up between strips, as with plain textures and many stripes. Each strip is only the wall height plus trim, so there is less waste.' },
      { q: 'My paper says half-drop. Can I use this?', a: 'Not reliably. A half-drop pattern shifts by half a repeat on every second strip, and this tool does not model that. Ask the retailer for a count and keep the batch numbers the same.' },
      { q: 'Should I buy a spare roll?', a: 'Many people do, since a later batch can differ slightly in color. One spare roll also covers a miscut strip.' },
    ],
    guide: 'wallpaper-pattern-repeat',
  },
  'MT-09': {
    heading: 'Working out tile boxes',
    paragraphs: [
      'Measure the surface in rectangles and add them together. For a shower or backsplash, treat each wall separately and leave out areas that will not be tiled. If the layout includes a border or feature strip in another tile, calculate it on its own, because it comes in different boxes.',
      'Use the coverage printed on the box whenever you can. If you only know the tile size and the number in a box, the tool can estimate coverage from the face area. That figure ignores the joints and any difference between the named size and the real size, so it is marked as approximate.',
      'Patterns and tile size drive the allowance. Diagonal layouts, large tiles in small rooms and walls with many outlets create more cuts. Natural stone may also need sorting for color. When the boxes arrive, compare the shade and caliber codes before opening them all.',
    ],
    table: { title: 'Tiles per square foot by named size', head: ['Tile size', 'Face area'], rows: [
      ['3 × 6 in', '0.125 ft² each, 8 per ft²'],
      ['6 × 6 in', '0.25 ft² each, 4 per ft²'],
      ['12 × 12 in', '1 ft² each'],
      ['12 × 24 in', '2 ft² each'],
      ['24 × 24 in', '4 ft² each'],
    ], note: 'Based on the named size. Real tiles are often slightly smaller, and joints are ignored.' },
    faq: [
      { q: 'What do shade and caliber mean?', a: 'Shade is the color of a production run and caliber is its exact size. Tiles from boxes with different codes may not line up or match, so try to get one code for the whole job.' },
      { q: 'Do I include the joints in the area?', a: 'No. Measure the surface itself. The coverage printed by the manufacturer is the figure to divide by.' },
      { q: 'Can I return leftover tile?', a: 'Often only full, unopened boxes, and only within a set period. Check the policy before you buy, then use the returns calculator to see what you might get back.' },
    ],
    guide: 'choosing-an-allowance',
  },
  'MT-10': {
    heading: 'Deciding what to return',
    paragraphs: [
      'Start with the receipt and the store’s written policy. You need the price actually paid per package after any discount, the restocking percentage, the deadline, and whether special orders are excluded. Then count only sealed packages in good condition.',
      'A return has costs of its own. Restocking is usually a percentage of the price, while shipping or collection is often a flat amount. That means returning one box may cost more than it brings back, and returning several together can make sense. Try different counts to see where it starts to pay.',
      'Before sending everything back, think about repairs. A box of matching flooring or tile can save a room later if one piece is damaged and the product has been discontinued. The tool shows how much coverage you would keep beside the refund.',
    ],
    table: { title: 'Policy details to look up', head: ['Detail', 'Typical wording'], rows: [
      ['Return window', 'Within a number of days of purchase or delivery'],
      ['Condition', 'Unopened, undamaged, original packaging'],
      ['Restocking fee', 'A percentage of the purchase price'],
      ['Exclusions', 'Special order, clearance, cut or tinted goods'],
    ] },
    faq: [
      { q: 'Will the store accept my return?', a: 'Only the store can say. The tool works out the money if the return is accepted under the terms you enter, and marks the result as an estimate while any term is unknown.' },
      { q: 'Can a return cost me money?', a: 'Yes. If shipping and restocking add up to more than the refund, the result is shown as a cost. In that case, keeping or giving away the material may be better.' },
      { q: 'Does the refund include sales tax?', a: 'The estimate uses the price you enter per package. Stores usually handle tax separately, so check your receipt if tax was charged.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-11': {
    heading: 'Measuring a room for paint',
    paragraphs: [
      'Measure the length of each wall and the height from the top of the baseboard to the ceiling. Take off doors and large windows, but do not worry about light switches or outlets. For a 12 × 12 ft room with 8 ft walls, the four walls come to 384 ft². One 3 × 7 ft door and two 3 × 4 ft windows bring that down to 339 ft².',
      'Coverage is the number that changes the answer most. The can gives a range for a smooth, sealed surface. Rough plaster, bare drywall, brick and strong color changes all use more, so take the lower end of the range when you are unsure.',
      'Count coats honestly. Two coats is a common plan for a finished look, while going from dark to light may need a tinted primer first. Work out primer in a separate calculation with the coverage from its own can. If you need more than one can of the same color, buy them together so they can be mixed for an even shade.',
    ],
    table: { title: 'Common can sizes', head: ['Can', 'Good to know'], rows: [
      ['1 quart (0.25 gal)', 'Trim, doors and touch-ups'],
      ['1 gallon', 'Many labels state roughly 250–400 ft² per coat'],
      ['5 gallons', 'Often cheaper per gallon on large jobs'],
      ['Metric: 1, 2.5, 5 and 10 L', 'Labels state m² per litre; switch the units first'],
    ], note: 'Always use the coverage on your own can.' },
    faq: [
      { q: 'How much paint do I need for a 12 × 12 room?', a: 'With 339 ft² of wall after openings, two coats and 350 ft² per gallon, the paint itself comes to about 1.94 gallons. A 10% allowance takes that to about 2.13, so three one-gallon cans, or two gallons plus a quart.' },
      { q: 'Should I include the ceiling?', a: 'Only if it gets the same paint. Ceiling paint is usually a different product with its own coverage, so run it as a separate calculation.' },
      { q: 'What is the allowance for?', a: 'Paint left in the tray and roller, uneven absorption and later touch-ups. Set it to 0 if you prefer to see the exact figure.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-12': {
    heading: 'Working out concrete volume',
    paragraphs: [
      'Concrete is ordered by volume, so thickness matters as much as length and width. Measure the inside of the forms, then check the depth in several places, because ground is seldom level. A 10 × 10 ft slab at 4 inches holds 33.3 ft³. At 5 inches it holds 41.7 ft³, which is a quarter more concrete for one extra inch.',
      'For small pads, bags are convenient. For larger pours, the bag count climbs fast: that same 4 inch slab needs more than sixty 80 lb bags with a 10% allowance. At that point compare the price of a ready-mix delivery, and ask about its minimum order and any short-load fee.',
      'The allowance is for uneven ground, spillage and forms that bow slightly. Running out in the middle of a pour is a serious problem, so round in the safe direction. Thickness, reinforcement and mix should come from your plans or a qualified professional. This tool only counts the material.',
    ],
    table: { title: 'Approximate yield of premix bags', head: ['Bag', 'Mixed volume'], rows: [
      ['40 lb', 'about 0.30 ft³'],
      ['50 lb', 'about 0.375 ft³'],
      ['60 lb', 'about 0.45 ft³'],
      ['80 lb', 'about 0.60 ft³'],
      ['1 cubic yard', '27 ft³, or about 45 bags of 80 lb'],
    ], note: 'Yields differ between products. Enter the figure printed on your bag.' },
    faq: [
      { q: 'How many 80 lb bags make a cubic yard?', a: 'At 0.6 ft³ per bag, 27 ÷ 0.6 = 45 bags, before any allowance.' },
      { q: 'Can I use this for footings or post holes?', a: 'For rectangular footings, yes: enter length, width and depth. Round holes are not covered here, so work out that volume separately.' },
      { q: 'Why does ready mix show a decimal amount?', a: 'Plants sell in their own steps, such as a quarter or half yard. Enter the supplier’s increment and the order rounds up to it. Without one, you see the exact planned volume.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-13': {
    heading: 'Counting drywall sheets',
    paragraphs: [
      'Measure every wall and the ceiling, and enter doors and large windows as openings. A 12 × 12 ft room with 8 ft walls has 384 ft² of wall and 144 ft² of ceiling, 528 ft² in total. With 10% extra and no openings deducted, that is 19 sheets of 4 × 8 ft or 13 sheets of 4 × 12 ft.',
      'Longer sheets mean fewer joints to finish, but they are heavy and must fit through the door, up the stairs and around corners. Check the route before you choose them.',
      'An area estimate assumes offcuts can be used somewhere. In rooms with many corners, closets or sloping ceilings that is often untrue, so raise the allowance or sketch the sheets on each wall. Moisture-resistant, fire-rated and standard boards should each have their own calculation.',
    ],
    table: { title: 'Common sheet sizes', head: ['Sheet', 'Area'], rows: [
      ['4 × 8 ft', '32 ft²'],
      ['4 × 10 ft', '40 ft²'],
      ['4 × 12 ft', '48 ft²'],
      ['54 in × 12 ft', '54 ft², made for 9 ft walls'],
      ['1200 × 2400 mm', '2.88 m²'],
    ] },
    faq: [
      { q: 'Should I deduct doors and windows?', a: 'Deduct large ones. For small windows, many people do not bother, since the piece cut out is rarely big enough to use elsewhere. Leaving them in gives you a safer count.' },
      { q: 'Does this include joint compound, tape and screws?', a: 'No. It counts sheets only. The compound and screw packaging gives coverage figures you can use for those.' },
      { q: 'What allowance makes sense?', a: 'Simple square rooms need less than rooms with angles, alcoves and many openings. If you are not sure, compare 10% and 15% and see whether the sheet count changes.' },
    ],
    guide: 'choosing-an-allowance',
  },
  'MT-14': {
    heading: 'Measuring beds for mulch',
    paragraphs: [
      'Split curved beds into rough rectangles and add up their areas. Being a little generous is fine. Around a tree, measure the square that the mulch ring fits into and take off about a fifth, since a circle covers around 79% of its square.',
      'Decide on the depth next, and measure what is already there. Topping up a bed that still has an inch of old mulch takes far less than starting on bare soil. Enter only the depth you will add.',
      'Bags are easy to carry and store, while bulk is usually cheaper for larger areas. One cubic yard equals thirteen and a half 2 ft³ bags, so compare the price of 14 bags with a yard delivered. Remember that bulk mulch needs somewhere to be tipped.',
    ],
    table: { title: 'What one cubic yard covers', head: ['Depth', 'Area covered'], rows: [
      ['1 in', '324 ft²'],
      ['2 in', '162 ft²'],
      ['3 in', '108 ft²'],
      ['4 in', '81 ft²'],
    ], note: 'Bags are commonly sold as 1.5, 2 or 3 ft³. Check yours.' },
    faq: [
      { q: 'How many bags of mulch are in a yard?', a: 'A cubic yard is 27 ft³. That is 13.5 bags of 2 ft³, 18 bags of 1.5 ft³ or 9 bags of 3 ft³.' },
      { q: 'Will mulch settle after I spread it?', a: 'Yes, most organic mulch settles over the first weeks. The tool does not model this, so use the allowance if you want extra.' },
      { q: 'Can I use this for compost or topsoil?', a: 'Yes. The volume calculation is the same for anything sold by the cubic foot or cubic yard. Settling will differ.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-15': {
    heading: 'Ordering gravel by volume or weight',
    paragraphs: [
      'Gravel is confusing to order because you measure volume but many yards sell by weight. The link between the two is bulk density: how much a cubic foot or yard of that stone weighs. It changes with the type of rock, the size of the pieces and how wet the pile is, so ask the supplier for the figure for the exact product.',
      'Measure the area in rectangles and choose the depth of each layer. If a path has a base layer and a different top layer, calculate them separately, since they are different products with different densities.',
      'Loose stone packs down when it is compacted, so the finished depth is less than the depth you spread. Your supplier can say how much to allow for the material. Enter that as the allowance, and check whether the quoted price is per ton or per cubic yard before comparing.',
    ],
    table: { title: 'Volume needed for 100 ft²', head: ['Depth', 'Volume'], rows: [
      ['1 in', '8.33 ft³ (0.31 yd³)'],
      ['2 in', '16.67 ft³ (0.62 yd³)'],
      ['3 in', '25 ft³ (0.93 yd³)'],
      ['4 in', '33.33 ft³ (1.23 yd³)'],
    ], note: 'A US ton is 2,000 lb. A metric tonne is 1,000 kg, about 2,205 lb.' },
    faq: [
      { q: 'How many tons are in a cubic yard of gravel?', a: 'It depends on the stone, and commonly falls somewhere above one ton. Divide the supplier’s weight per cubic yard by 2,000 to get the figure for your product.' },
      { q: 'Why does the tool not fill in a density?', a: 'A built-in guess could be wrong enough to leave you short or paying for stone you do not need. The supplier’s figure is one phone call away.' },
      { q: 'Can I order without knowing the density?', a: 'Yes, if you buy by volume. Switch how you buy to a volume option, by the bag or in bulk, and leave the density blank. You only need it for orders by weight.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-16': {
    heading: 'Measuring trim, wall by wall',
    paragraphs: [
      'Measure each wall along the floor and enter it as a run. Then add the width of every door opening, measured to the outside of the casing, because baseboard stops there. In a 12 × 12 ft room with one 3 ft door, the net length is 45 ft.',
      'Total length is only half the story. Trim comes in fixed lengths, and a visible joint in the middle of a wall is something most people want to avoid. Before buying, match pieces to walls on paper: a 12 ft wall takes one 12 ft piece neatly, but needs two pieces and a joint with 8 ft stock.',
      'Every mitered corner uses a little extra on both pieces, and miscuts happen. Choose an allowance that reflects the number of corners. If your walls are close to a stock length, go one size up so you have room to trim the ends.',
    ],
    table: { title: 'A 12 × 12 ft room (45 ft net, 10% extra)', head: ['Stock length', 'Pieces by length only'], rows: [
      ['8 ft', '7 pieces, 56 ft'],
      ['12 ft', '5 pieces, 60 ft'],
      ['16 ft', '4 pieces, 64 ft'],
    ], note: 'A minimum by total length. Your cut plan may need more.' },
    faq: [
      { q: 'Can I use this for crown molding or door casing?', a: 'Yes, for total length. Crown usually has no door gaps to subtract. For casing, enter each side and top as a run, and choose a stock length that covers a full side in one piece.' },
      { q: 'Why might I need more pieces than shown?', a: 'The count assumes every offcut can be used. If a 2 ft leftover fits nowhere, it is lost. The result is the least you could need, not a cutting plan.' },
      { q: 'Do I measure to the wall or the casing?', a: 'To the outside edge of the door casing. Measuring to the opening itself makes the gap too small and the trim total slightly too long.' },
    ],
    guide: 'choosing-an-allowance',
  },
  'MT-17': {
    heading: 'Counting insulation packages',
    paragraphs: [
      'Measure the area to be insulated and take off windows and doors. Then read the coverage from the package. It already reflects the number and size of the pieces inside, so there is no need to count batts. Coverage changes with thickness, which means the same brand can have very different figures for two products on the same shelf.',
      'Match the width to your framing. Batts are made to fit common stud and joist spacing, and cutting full rolls down the length wastes time and material. Measure the clear space between framing members before you order.',
      'Whether the framing area is included also matters. Some labels state coverage that allows for studs, others give the area of the material alone. If the label is not clear, ask. For the R-value you need, follow your local rules or an energy professional. This tool handles quantity only.',
    ],
    table: { title: 'Common batt widths', head: ['Framing spacing', 'Batt width'], rows: [
      ['16 in on center', '15 in for wood studs'],
      ['24 in on center', '23 in for wood studs'],
      ['Metal studs', 'Often full width: 16 or 24 in'],
      ['8 ft wall', 'Pre-cut batts of about 93 in'],
    ], note: 'A 15 × 93 in batt covers about 9.7 ft².' },
    faq: [
      { q: 'Can I combine two thicknesses in one calculation?', a: 'No. Different thicknesses have different coverage, so run one calculation for each product and add the packages yourself.' },
      { q: 'Does the tool tell me which R-value to use?', a: 'No. Requirements depend on your climate, the part of the building and local code. The label box is there so your printout shows which product you calculated.' },
      { q: 'Does it work for loose-fill insulation?', a: 'Yes, if the bag states coverage at your target thickness. Use the figure from the row that matches the depth you want, since coverage per bag falls as depth rises.' },
    ],
    guide: 'net-planned-purchased',
  },
  'MT-18': {
    heading: 'Planning deck boards',
    paragraphs: [
      'Use the real width of the board, not the name on the shelf. A board sold as 5/4 × 6 or 2 × 6 is normally 5.5 inches wide, and half an inch per row adds up quickly over a whole deck. Measure one if you can, especially with composite boards.',
      'Next decide which way the boards run. That choice sets the number of rows and the board length you need. If you can buy boards as long as the deck, each row is one piece with no butt joints. If not, the tool counts extra pieces per row and does not assume that offcuts can start the next one.',
      'The gap also changes the count. Across 120 inches with 5.5 inch boards, a 1/4 inch gap needs 21 rows and a 1/8 inch gap needs 22. Follow the manufacturer’s spacing for your material, because some boards shrink after installation and others expand with heat.',
    ],
    table: { title: 'Named size and usual real width', head: ['Sold as', 'Actual width'], rows: [
      ['5/4 × 6', '5.5 in'],
      ['2 × 6', '5.5 in'],
      ['2 × 4', '3.5 in'],
      ['Common lengths', '8, 10, 12, 16 and 20 ft'],
    ], note: 'Composite boards vary by brand. Use the maker’s data sheet.' },
    faq: [
      { q: 'Does this include joists, posts and screws?', a: 'No. It covers surface boards only. The frame needs a design suited to your span, loads and local code, which is a job for plans or a professional.' },
      { q: 'What about a picture-frame border or diagonal boards?', a: 'Neither is modeled. For a border, calculate the inner rectangle here and add the border boards by length. Diagonal boards need a higher allowance and a drawing.' },
      { q: 'Why does the last row matter?', a: 'The rows are rounded up, so the last board may need to be cut lengthwise. If only a sliver is left, adjust the gap slightly or start with a cut board to balance both edges.' },
    ],
    guide: 'choosing-an-allowance',
  },
  'MT-19': {
    heading: 'Finding the right grout coverage',
    paragraphs: [
      'Grout fills the space between tiles, so the amount depends on the joints and not only on the area. Small mosaic tiles have far more joint length per square foot than large tiles. Wider joints and thicker tiles add to it again. The same bag can cover many times more floor with one tile than with another.',
      'That is why this page asks for the manufacturer’s coverage. Look for the chart on the bag or in the product data sheet, find the row for your tile size and thickness, and read across to your joint width. Then enter that number here and let the tool handle allowance and rounding.',
      'Buy enough for the whole job in one go, with the same color and batch, because shades can vary between batches. Keep a little dry powder in a sealed container for repairs. Note the color name and product code as well: they are hard to work out later from a finished floor.',
    ],
    table: { title: 'What makes grout go further, or less far', head: ['Change', 'Effect on coverage'], rows: [
      ['Larger tiles', 'More area per bag'],
      ['Wider joints', 'Less area per bag'],
      ['Thicker tiles', 'Less area per bag'],
      ['Mosaics', 'Much less area per bag'],
    ] },
    faq: [
      { q: 'Can the tool work out coverage from my tile size?', a: 'No. That would mean assuming a product density and a joint depth. The maker’s chart is based on the actual product, so it is the better source.' },
      { q: 'Is the coverage chart exact?', a: 'It is an estimate. Uneven tile edges, deeper joints and grout washed away while cleaning all use more, which is what the allowance is for.' },
      { q: 'What if my floor has two tile sizes?', a: 'Calculate each part separately with its own coverage, add the planned amounts, and then round up to whole bags if the same grout is used throughout.' },
    ],
    guide: 'choosing-an-allowance',
  },
  'MT-20': {
    heading: 'Finding the right adhesive coverage',
    paragraphs: [
      'Adhesive coverage is set mostly by the trowel. A larger notch leaves a thicker bed and uses more from each bag. The tile maker or the adhesive data sheet will suggest a notch for your tile size, and the bag then lists coverage for that notch.',
      'Treat the printed figure as a range. A flat, smooth surface lands near the top of it, while an uneven floor lands near the bottom or below. Large tiles are often back-buttered, which means spreading a thin coat on the tile as well as the floor. That takes extra material which the trowel figure may not include.',
      'After the first few tiles, lift one to check how well the adhesive has transferred, and see how much of the bag you have used. If you are getting through it faster than planned, change the coverage here and order the rest early. Mixed adhesive does not keep, so unopened bags are the only useful surplus.',
    ],
    table: { title: 'Notch size and coverage', head: ['Notch', 'What to expect'], rows: [
      ['Small V-notch', 'Thinnest bed and most area per bag; small wall tile'],
      ['1/4 × 1/4 in square', 'Medium bed'],
      ['1/4 × 3/8 in square', 'Thicker bed, less area per bag'],
      ['1/2 × 1/2 in square', 'Thickest of these and least area per bag; large tile'],
    ], note: 'General pattern only. Follow the tile and adhesive makers for the right notch.' },
    faq: [
      { q: 'Is thinset the same as tile adhesive?', a: 'Thinset is a cement-based tile adhesive sold as powder. Ready-mixed adhesives in tubs also exist and state their own coverage. The calculation works for either, one product at a time.' },
      { q: 'How much extra is needed for back-buttering?', a: 'It depends on the tile and how you spread it. Check whether the data sheet gives a figure. If it does not, lower the coverage you enter so you are not caught short.' },
      { q: 'Does the tool choose a trowel for me?', a: 'No. You can note the trowel and surface in the label box, so your printout shows what the coverage figure was based on.' },
    ],
    guide: 'choosing-an-allowance',
  },
};

/** Short introduction for each category page. */
export const CATEGORY_NOTES: Record<CategoryId, string[]> = {
  'flooring-tile': [
    'Floors and tiled surfaces are sold by the box or the bag, so the question is always how many whole packages cover your area plus a sensible extra. Start with the flooring or tile calculator, and use the same net area for the grout and adhesive so the order fits together.',
    'Keep the coverage printed on each package to hand. It differs between products that look alike, and it matters more to the result than any other number. For tile, check that shade and caliber codes match before you open the boxes.',
  ],
  'paint-interiors': [
    'These calculators start from the same measurements: the length and height of each wall, less doors and windows. Measure a room once, write it down, and reuse the figures for drywall, paint and trim.',
    'Each material is bought differently. Paint is sold by volume and depends on the number of coats. Drywall comes in sheets, wallpaper in strips cut from a roll, and trim in fixed lengths. That is why one area figure cannot answer all four questions.',
  ],
  construction: [
    'Concrete is a volume and insulation is an area, but both are easy to under-order. A small change in slab thickness adds a lot of concrete, and insulation coverage changes with thickness even within one brand.',
    'The calculators here count material only. They do not design a slab, choose a mix or tell you which R-value your building needs. Take those from your plans, local rules or a qualified professional, then use the tools to turn them into bags, yards or packages.',
  ],
  landscaping: [
    'Mulch and gravel are spread by depth, so the amount you need is the area multiplied by how deep you want it. Doubling the depth doubles the order, which makes depth the first thing to settle.',
    'Garden centers sell by the bag and yards sell in bulk, by the cubic yard or by the ton. The calculators show the volume in more than one unit so you can compare both. For anything sold by weight, ask the supplier how much their product weighs per cubic yard.',
  ],
  'wood-decking': [
    'Deck boards are counted by rows, not by area. The real width of the board, the gap between boards and the direction they run decide how many rows you need, and the board length decides whether each row is a single piece.',
    'Named sizes are misleading here: a 2 × 6 is normally 5.5 inches wide. Use the actual width from the data sheet or a tape measure. The calculator covers rectangular surfaces and leaves the frame, fasteners and stairs to your plans.',
  ],
  'purchasing-cost': [
    'These tools are for the moment you spend money. Use them alongside any calculator on the site, or with figures from your installer, to see whether an order is large enough and what it will really cost.',
    'Before ordering, Purchase Check looks for shortages, while Package Comparison and Supplier Quote Comparison show which offer costs least for your quantity. After delivery, Overbuy / Shortage and the returns tool help with what is left. A missing cost is always shown as unknown and never counted as zero.',
  ],
};
