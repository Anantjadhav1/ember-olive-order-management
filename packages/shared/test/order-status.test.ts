import { describe, expect, it } from 'vitest';
import {
  allowedTransitions,
  canCancel,
  canTransition,
  nextOrderStatus,
} from '../src/order-status.js';

describe('order lifecycle', () => {
  it('moves forward one step at a time', () => {
    expect(nextOrderStatus('PLACED')).toBe('CONFIRMED');
    expect(nextOrderStatus('OUT_FOR_DELIVERY')).toBe('DELIVERED');
    expect(nextOrderStatus('DELIVERED')).toBeNull();
    expect(nextOrderStatus('CANCELLED')).toBeNull();
  });

  it('lets staff advance orders but not skip steps', () => {
    const staff = { role: 'STAFF' as const, isOwner: false };
    expect(canTransition('PLACED', 'CONFIRMED', staff)).toBe(true);
    expect(canTransition('PLACED', 'PREPARING', staff)).toBe(false);
    expect(canTransition('DELIVERED', 'PLACED', staff)).toBe(false);
  });

  it('never lets customers advance an order', () => {
    const customer = { role: 'CUSTOMER' as const, isOwner: true };
    expect(allowedTransitions('PLACED', customer)).toEqual(['CANCELLED']);
    expect(allowedTransitions('CONFIRMED', customer)).toEqual([]);
  });
});

describe('cancellation rules', () => {
  it('allows customers to cancel only their own PLACED orders', () => {
    expect(canCancel('PLACED', { role: 'CUSTOMER', isOwner: true })).toBe(true);
    expect(canCancel('PLACED', { role: 'CUSTOMER', isOwner: false })).toBe(false);
    expect(canCancel('CONFIRMED', { role: 'CUSTOMER', isOwner: true })).toBe(false);
  });

  it('limits staff to orders that have not started cooking', () => {
    const staff = { role: 'STAFF' as const, isOwner: false };
    expect(canCancel('CONFIRMED', staff)).toBe(true);
    expect(canCancel('PREPARING', staff)).toBe(false);
  });

  it('lets administrators cancel until the order leaves the kitchen', () => {
    const admin = { role: 'ADMIN' as const, isOwner: false };
    expect(canCancel('READY', admin)).toBe(true);
    expect(canCancel('OUT_FOR_DELIVERY', admin)).toBe(false);
    expect(canCancel('DELIVERED', admin)).toBe(false);
  });
});
