/**
 * The five chapters of the signature-dessert sequence. `start` is a position on the
 * scene's timeline (0 → DESSERT_TIMELINE_LENGTH), which the pinned section scrubs with
 * the scroll position. Kept free of three.js so the section markup and tests can use it.
 */
export const DESSERT_TIMELINE_LENGTH = 13.5;

export const DESSERT_STEPS = [
  {
    id: 'base',
    title: 'The base',
    text: 'A dark chocolate sponge, still warm from the oven, settles onto the plate.',
    start: 0,
  },
  {
    id: 'cream',
    title: 'The cream',
    text: 'Silky vanilla-bean cream is poured on and spread right to the edge.',
    start: 1.6,
  },
  {
    id: 'layers',
    title: 'The layers',
    text: 'Two more sponges and another layer of cream, then glossy ganache that drips down the sides.',
    start: 3.4,
  },
  {
    id: 'cherry',
    title: 'The cherry',
    text: 'One fresh, glossy cherry, dropped right on top.',
    start: 8.7,
  },
  {
    id: 'reveal',
    title: 'The reveal',
    text: 'Slice it open: three layers of sponge, cream and chocolate in every forkful.',
    start: 10.1,
  },
] as const;

export type DessertStepId = (typeof DESSERT_STEPS)[number]['id'];

/** Index of the chapter shown at a scroll progress between 0 and 1. */
export function stepAt(progress: number): number {
  const time = Math.min(Math.max(progress, 0), 1) * DESSERT_TIMELINE_LENGTH;
  let index = 0;
  DESSERT_STEPS.forEach((step, stepIndex) => {
    // Tolerance for floating point: progress × length can land a hair before `start`.
    if (time + 1e-9 >= step.start) index = stepIndex;
  });
  return index;
}
