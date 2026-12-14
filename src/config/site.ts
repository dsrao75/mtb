export const SITE = {
  name: 'MaterialToolbox',
  domain: 'MaterialToolbox.com',
  url: 'https://materialtoolbox.com',
  tagline: 'Make every material count.',
  promise: 'Calculate. Compare. Optimize. Save.',
  description:
    'Free material purchasing tools for homeowners, designers and contractors. Check an order before you buy, compare packages and quotes, and see the true cost — calculated privately in your browser.',
  /** Placeholder until the owner confirms a monitored contact address (see README). */
  contactEmail: 'hello@materialtoolbox.com',
  legalUpdated: '2026-12-14',
} as const;

export const NAV = [
  { href: '/', label: 'Home' },
  { href: '/tools/', label: 'Calculators' },
  { href: '/guides/', label: 'Guides' },
  { href: '/about/', label: 'About' },
] as const;
