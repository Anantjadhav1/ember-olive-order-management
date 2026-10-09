/**
 * Static brand content. Contact details, address, hours and testimonials are DEMO data
 * for this portfolio project and are labelled as such in the interface.
 */
export const SITE = {
  name: 'EMBER & OLIVE',
  tagline: 'Crafted with fire. Served with love.',
  description:
    'A modern wood-fire kitchen. Hearth-cooked plates, stone-milled dough and good olive oil, delivered warm to your door.',
  city: 'Pune',
  address: {
    line1: '14 Hearth Lane, Koregaon Park',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
  },
  phone: '+91 20 0000 0000',
  email: 'hello@emberandolive.example',
  hours: [
    { days: 'Monday – Thursday', time: '12:00 – 23:00' },
    { days: 'Friday – Saturday', time: '12:00 – 00:30' },
    { days: 'Sunday', time: '11:00 – 23:00' },
  ],
  socials: [
    { label: 'Instagram', handle: '@emberandolive' },
    { label: 'X', handle: '@emberandolive' },
  ],
} as const;

export const NAV_LINKS = [
  { to: '/menu', label: 'Menu' },
  { to: '/#story', label: 'Our story' },
  { to: '/#visit', label: 'Visit' },
  { to: '/account/orders', label: 'Track an order' },
] as const;

export const TESTIMONIALS = [
  {
    quote:
      'The lamb ragù tasted like someone had been tending it all afternoon, and it arrived hot. That never happens with delivery.',
    name: 'Riya M.',
    detail: 'Ordered the Lamb Ragù Pappardelle',
  },
  {
    quote:
      'Blistered, smoky crust and proper burrata. We now do Friday pizza night with Ember & Olive every week.',
    name: 'Kabir & Ana',
    detail: 'Regulars since the first month',
  },
  {
    quote:
      'I could follow the order from the hearth to my door, minute by minute. The tracking is as good as the food.',
    name: 'Dev S.',
    detail: 'Ordered the Hearth Mixed Grill',
  },
] as const;

export const PHILOSOPHY = [
  {
    kicker: 'I. Fire',
    title: 'Everything meets the flame.',
    body: 'Our hearth burns seasoned mango and oak at 450°C. Pizzas blister in ninety seconds, meats rest over embers, and even the vegetables carry a little smoke.',
    image: 'grill-smoke',
    alt: 'Skewers of marinated meat grilling over smoke and embers',
  },
  {
    kicker: 'II. Olive',
    title: 'Good fat, honest produce.',
    body: 'Cold-pressed olive oil, stone-milled flour and vegetables from farms within a day’s drive. We cook with fewer ingredients and better ones.',
    image: 'ingredients',
    alt: 'Bowls of fresh, colourful ingredients arranged on a counter',
  },
  {
    kicker: 'III. Table',
    title: 'Made to be shared.',
    body: 'Big plates, torn bread and long evenings. Whether you dine in or order home, every dish leaves the pass ready for the table.',
    image: 'plated-table',
    alt: 'A plated dish being served at a candlelit dining table',
  },
] as const;

export const INGREDIENTS = [
  {
    image: 'olive-oil',
    title: 'Cold-pressed olive oil',
    body: 'Single-estate, green and peppery. We finish almost every plate with it.',
    alt: 'A glass bottle of golden olive oil beside fresh olives',
  },
  {
    image: 'bread',
    title: 'Stone-milled flour',
    body: 'Dough ferments for 48 hours for a light, blistered crust.',
    alt: 'Rustic loaves of bread dusted with flour',
  },
  {
    image: 'tomatoes',
    title: 'Sun-ripe tomatoes',
    body: 'Vine-ripened and roasted down slowly for our sauces.',
    alt: 'Ripe vine tomatoes in a wooden bowl',
  },
] as const;
