import type { OrderStatus, PaymentMethod, PaymentStatus } from './order-status.js';
import type { OrderTotals } from './pricing.js';
import type { Role } from './roles.js';
import type { DashboardRange } from './schemas/order.js';
import type { SelectionType } from './schemas/menu.js';

/* ---------- API envelopes ---------- */

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ValidationIssue[];
    requestId?: string;
  };
}

export interface ApiData<T> {
  data: T;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

/* ---------- Users & auth ---------- */

export interface UserDto {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  createdAt: string;
}

export interface AdminUserDto extends UserDto {
  isActive: boolean;
  lastLoginAt: string | null;
  orderCount: number;
}

export interface SessionDto {
  user: UserDto | null;
  /** Synchronizer token required in the X-CSRF-Token header for authenticated writes. */
  csrfToken: string | null;
}

export interface AddressDto {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

/* ---------- Menu ---------- */

export interface PublicConfigDto {
  currency: string;
  locale: string;
  taxRateBps: number;
  deliveryFeeMinor: number;
  freeDeliveryThresholdMinor: number | null;
  minOrderSubtotalMinor: number;
  estimatedDeliveryMinutes: number;
}

export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
}

export interface CategoryRef {
  id: number;
  name: string;
  slug: string;
}

export interface MenuItemSummaryDto {
  id: number;
  slug: string;
  name: string;
  shortDescription: string;
  priceMinor: number;
  imageUrl: string | null;
  imageAlt: string | null;
  category: CategoryRef;
  isVegetarian: boolean;
  isVegan: boolean;
  isGlutenFree: boolean;
  spiceLevel: number;
  isAvailable: boolean;
  isFeatured: boolean;
  isChefSpecial: boolean;
  /** True when the dish has option groups the guest should look at before adding. */
  hasOptions: boolean;
  /** Number of portions ordered across non-cancelled orders. */
  orderCount: number;
}

export interface MenuOptionDto {
  id: number;
  name: string;
  priceDeltaMinor: number;
  isDefault: boolean;
  isAvailable: boolean;
}

export interface MenuOptionGroupDto {
  id: number;
  name: string;
  selectionType: SelectionType;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: MenuOptionDto[];
}

export interface MenuItemDetailDto extends MenuItemSummaryDto {
  description: string;
  allergens: string[];
  calories: number | null;
  prepTimeMinutes: number;
  optionGroups: MenuOptionGroupDto[];
}

export interface AdminMenuItemDto extends MenuItemDetailDto {
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Cart & quotes ---------- */

export interface SelectedOptionDto {
  id: number;
  groupName: string;
  name: string;
  priceDeltaMinor: number;
}

export type QuoteIssueCode =
  | 'ITEM_NOT_FOUND'
  | 'ITEM_UNAVAILABLE'
  | 'OPTION_UNAVAILABLE'
  | 'OPTION_INVALID'
  | 'OPTION_REQUIRED'
  | 'OPTION_LIMIT';

export interface QuoteIssue {
  lineIndex: number;
  code: QuoteIssueCode;
  message: string;
}

export interface QuoteLineDto {
  lineIndex: number;
  menuItemId: number;
  slug: string | null;
  name: string;
  imageUrl: string | null;
  quantity: number;
  basePriceMinor: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  options: SelectedOptionDto[];
  isAvailable: boolean;
}

export interface AppliedPromoDto {
  code: string;
  description: string | null;
  discountMinor: number;
}

export interface QuoteDto {
  lines: QuoteLineDto[];
  totals: OrderTotals;
  promo: AppliedPromoDto | null;
  promoError: string | null;
  issues: QuoteIssue[];
  canCheckout: boolean;
}

/* ---------- Orders ---------- */

export interface OrderItemDto {
  id: number;
  menuItemId: number | null;
  slug: string | null;
  name: string;
  imageUrl: string | null;
  quantity: number;
  basePriceMinor: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  specialInstructions: string | null;
  options: SelectedOptionDto[];
}

export interface OrderStatusEventDto {
  id: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedBy: { id: number; fullName: string; role: Role } | null;
  createdAt: string;
}

export interface OrderSummaryDto {
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalMinor: number;
  itemCount: number;
  itemsPreview: string[];
  customerName: string;
  placedAt: string;
  updatedAt: string;
}

export interface OrderDetailDto extends OrderSummaryDto {
  customer: { id: number; fullName: string; email: string; phone: string };
  delivery: {
    recipientName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    instructions: string | null;
  };
  items: OrderItemDto[];
  totals: {
    subtotalMinor: number;
    discountMinor: number;
    taxMinor: number;
    deliveryFeeMinor: number;
    totalMinor: number;
  };
  promoCode: string | null;
  cancelReason: string | null;
  estimatedDeliveryAt: string | null;
  statusHistory: OrderStatusEventDto[];
  /** Statuses the requesting user may move this order to. */
  allowedTransitions: OrderStatus[];
}

/* ---------- Notifications ---------- */

export interface NotificationDto {
  id: number;
  type: string;
  title: string;
  body: string;
  orderNumber: string | null;
  readAt: string | null;
  createdAt: string;
}

/* ---------- Dashboard ---------- */

export interface DashboardDto {
  range: DashboardRange;
  generatedAt: string;
  kpis: {
    ordersToday: number;
    awaitingConfirmation: number;
    inKitchen: number;
    outForDelivery: number;
    completedInRange: number;
    cancelledInRange: number;
    ordersInRange: number;
    /** Revenue figures are only included for administrators. */
    revenueInRangeMinor: number | null;
    averageOrderValueMinor: number | null;
  };
  ordersByDay: Array<{ date: string; orders: number; revenueMinor: number | null }>;
  statusDistribution: Array<{ status: OrderStatus; count: number }>;
  popularDishes: Array<{ menuItemId: number | null; name: string; quantity: number }>;
  recentActivity: Array<{
    orderNumber: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    actorName: string | null;
    createdAt: string;
  }>;
}

/* ---------- Realtime ---------- */

export interface OrderRealtimeEvent {
  orderNumber: string;
  status: OrderStatus;
  previousStatus: OrderStatus | null;
  updatedAt: string;
}

/**
 * Events the server pushes over Socket.IO. They only announce that something changed;
 * clients refetch the authoritative data over REST. Clients never emit events.
 */
export interface RealtimeServerEvents {
  /** To the staff room: a customer placed an order. */
  'order:created': (event: OrderRealtimeEvent) => void;
  /** To the owner's room and the staff room: an order moved to a new status. */
  'order:updated': (event: OrderRealtimeEvent) => void;
  /** To the owner's room: a new notification is waiting. */
  'notification:created': () => void;
}
