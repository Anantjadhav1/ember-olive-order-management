import { describe, expect, it } from 'vitest';
import { applyBasisPoints, formatMoney, fromMinor, toMinor } from '../src/money.js';

describe('toMinor', () => {
  it('parses DECIMAL strings returned by MySQL without floating-point drift', () => {
    expect(toMinor('349.00')).toBe(34_900);
    expect(toMinor('0.10')).toBe(10);
    expect(toMinor('19.9')).toBe(1_990);
    expect(toMinor('1249')).toBe(124_900);
  });

  it('accepts numbers with at most two decimals', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(toMinor(12)).toBe(1_200);
  });

  it('rejects malformed input', () => {
    expect(() => toMinor('12.345')).toThrow(RangeError);
    expect(() => toMinor('abc')).toThrow(RangeError);
    expect(() => toMinor(Number.NaN)).toThrow(RangeError);
  });
});

describe('fromMinor', () => {
  it('produces DECIMAL(10,2) strings', () => {
    expect(fromMinor(34_900)).toBe('349.00');
    expect(fromMinor(5)).toBe('0.05');
    expect(fromMinor(-150)).toBe('-1.50');
  });

  it('round-trips with toMinor', () => {
    for (const value of [0, 1, 99, 100, 12_345, 99_999_999]) {
      expect(toMinor(fromMinor(value))).toBe(value);
    }
  });

  it('rejects fractional minor units', () => {
    expect(() => fromMinor(1.5)).toThrow(RangeError);
  });
});

describe('applyBasisPoints', () => {
  it('rounds half up to the nearest minor unit', () => {
    expect(applyBasisPoints(34_900, 500)).toBe(1_745);
    expect(applyBasisPoints(10, 500)).toBe(1); // 0.5 -> 1
    expect(applyBasisPoints(9, 500)).toBe(0); // 0.45 -> 0
  });
});

describe('formatMoney', () => {
  it('hides decimals for whole amounts and shows them otherwise', () => {
    expect(formatMoney(34_900)).toBe('₹349');
    expect(formatMoney(1_745)).toBe('₹17.45');
    expect(formatMoney(124_900)).toBe('₹1,249');
  });
});
