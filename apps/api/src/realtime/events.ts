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
}

/**
 * In-process domain events. Services publish here AFTER their database transaction has
 * committed; the Socket.IO layer subscribes and forwards notifications to the right
 * rooms. The database stays the source of truth: events only say "something changed".
 */
export const domainEvents = new EventEmitter<DomainEvents>();
domainEvents.setMaxListeners(50);
