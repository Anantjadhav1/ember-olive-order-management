import type { Role } from './roles.js';

export const ORDER_STATUSES = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** The happy-path lifecycle, in order. CANCELLED is a side exit. */
export const ORDER_FLOW: readonly OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
];

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = ['DELIVERED', 'CANCELLED'];

export function isTerminalStatus(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.includes(status);
}

/** The next forward step in the lifecycle, or null when the order is finished. */
export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  if (status === 'CANCELLED') return null;
  const index = ORDER_FLOW.indexOf(status);
  return ORDER_FLOW[index + 1] ?? null;
}

/**
 * Business rules for cancellation:
 * - Customers may cancel their own order only while it is still PLACED (not yet accepted).
 * - Staff may cancel orders that have not started cooking (PLACED, CONFIRMED).
 * - Administrators may also cancel orders that are PREPARING or READY.
 * - Orders that are OUT_FOR_DELIVERY, DELIVERED or already CANCELLED cannot be cancelled.
 */
const CANCELLABLE_BY: Record<Role, readonly OrderStatus[]> = {
  CUSTOMER: ['PLACED'],
  STAFF: ['PLACED', 'CONFIRMED'],
  ADMIN: ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'],
};

export interface TransitionActor {
  role: Role;
  /** True when the actor placed the order. */
  isOwner: boolean;
}

export function canCancel(status: OrderStatus, actor: TransitionActor): boolean {
  if (actor.role === 'CUSTOMER' && !actor.isOwner) return false;
  return CANCELLABLE_BY[actor.role].includes(status);
}

/** Every status the actor may move the order to from its current status. */
export function allowedTransitions(from: OrderStatus, actor: TransitionActor): OrderStatus[] {
  const result: OrderStatus[] = [];
  if (actor.role === 'STAFF' || actor.role === 'ADMIN') {
    const next = nextOrderStatus(from);
    if (next) result.push(next);
  }
  if (canCancel(from, actor)) result.push('CANCELLED');
  return result;
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: TransitionActor): boolean {
  return allowedTransitions(from, actor).includes(to);
}

export type StatusTone = 'neutral' | 'info' | 'warning' | 'progress' | 'success' | 'danger';

export interface OrderStatusMeta {
  label: string;
  customerTitle: string;
  customerDescription: string;
  /** Verb used on the staff action button that moves an order INTO this status. */
  actionLabel: string;
  tone: StatusTone;
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
  PLACED: {
    label: 'Placed',
    customerTitle: 'Order received',
    customerDescription: 'Your order is with the restaurant and waiting to be accepted.',
    actionLabel: 'Mark as placed',
    tone: 'info',
  },
  CONFIRMED: {
    label: 'Confirmed',
    customerTitle: 'Order confirmed',
    customerDescription: 'The kitchen has accepted your order and queued it for the fire.',
    actionLabel: 'Confirm order',
    tone: 'info',
  },
  PREPARING: {
    label: 'Preparing',
    customerTitle: 'On the fire',
    customerDescription: 'Our chefs are cooking your dishes right now.',
    actionLabel: 'Start preparing',
    tone: 'warning',
  },
  READY: {
    label: 'Ready',
    customerTitle: 'Packed and ready',
    customerDescription: 'Your order is packed and waiting for a rider.',
    actionLabel: 'Mark ready',
    tone: 'progress',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for delivery',
    customerTitle: 'On the way',
    customerDescription: 'A rider is bringing your order to you.',
    actionLabel: 'Hand to rider',
    tone: 'progress',
  },
  DELIVERED: {
    label: 'Delivered',
    customerTitle: 'Delivered',
    customerDescription: 'Enjoy your meal. Thank you for ordering with us.',
    actionLabel: 'Mark delivered',
    tone: 'success',
  },
  CANCELLED: {
    label: 'Cancelled',
    customerTitle: 'Order cancelled',
    customerDescription: 'This order was cancelled and will not be prepared.',
    actionLabel: 'Cancel order',
    tone: 'danger',
  },
};

export const PAYMENT_METHODS = ['CASH_ON_DELIVERY', 'CARD_ON_DELIVERY'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'Cash on delivery',
  CARD_ON_DELIVERY: 'Card on delivery',
};

export const PAYMENT_STATUSES = ['UNPAID', 'PAID', 'VOID'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
