import { EventEmitter } from 'node:events';
import type { OrderStatus } from '@ember-olive/shared';

export interface OrderChange {
  orderId: number;
  orderNumber: string;
  userId: number;
  status: OrderStatus;
  previousStatus: OrderStatus | null;
  updatedAt: string;
}

interface DomainEvents {
  'order:created': [OrderChange];
  'order:updated': [OrderChange];
  'notification:created': [{ userId: number }];
  /** A single session was signed out or regenerated. */
  'session:ended': [{ sid: string }];
  /** Some or all of a user's sessions were revoked (password change, access change). */
  'user:sessions-revoked': [{ userId: number; exceptSid?: string }];
}

/**
 * In-process domain events. Services publish here AFTER their database transaction has
 * committed; the Socket.IO layer subscribes and forwards notifications to the right
 * rooms. The database stays the source of truth: events only say "something changed".
 */
export const domainEvents = new EventEmitter<DomainEvents>();
domainEvents.setMaxListeners(50);
