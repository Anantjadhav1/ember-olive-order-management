import { describe, expect, it } from 'vitest';
import { DESSERT_STEPS, DESSERT_TIMELINE_LENGTH, stepAt } from './steps';

describe('signature dessert steps', () => {
  it('starts with the base and ends with the reveal', () => {
    expect(DESSERT_STEPS.map((step) => step.id)).toEqual([
      'base',
      'cream',
      'layers',
      'cherry',
      'reveal',
    ]);
    expect(stepAt(0)).toBe(0);
    expect(stepAt(1)).toBe(DESSERT_STEPS.length - 1);
  });

  it('switches chapter exactly where each one starts on the timeline', () => {
    DESSERT_STEPS.forEach((step, index) => {
      const at = step.start / DESSERT_TIMELINE_LENGTH;
      expect(stepAt(at)).toBe(index);
      if (index > 0) expect(stepAt(at - 0.001)).toBe(index - 1);
    });
  });

  it('keeps chapters in order and inside the timeline', () => {
    const starts = DESSERT_STEPS.map((step) => step.start);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(Math.max(...starts)).toBeLessThan(DESSERT_TIMELINE_LENGTH);
  });

  it('clamps progress outside 0–1', () => {
    expect(stepAt(-0.5)).toBe(0);
    expect(stepAt(4)).toBe(DESSERT_STEPS.length - 1);
  });
});
