/**
 * Central query-key factory. Keeping keys in one place makes invalidation predictable:
 * e.g. invalidating ['orders'] refreshes every order list and detail view.
 */
export const queryKeys = {
  session: ['session'] as const,
  config: ['config'] as const,
  categories: ['categories'] as const,
  menu: (params: Record<string, unknown>) => ['menu', 'list', params] as const,
  menuAll: ['menu'] as const,
  menuItem: (slug: string) => ['menu', 'item', slug] as const,
  featured: ['menu', 'featured'] as const,
  chefSpecials: ['menu', 'chef-specials'] as const,
  quote: (input: unknown) => ['quote', input] as const,
  addresses: ['addresses'] as const,
  notifications: ['notifications'] as const,
  orders: {
    all: ['orders'] as const,
    mine: (page: number) => ['orders', 'mine', page] as const,
    detail: (orderNumber: string) => ['orders', 'detail', orderNumber] as const,
  },
  staff: {
    all: ['staff'] as const,
    orders: (params: Record<string, unknown>) => ['staff', 'orders', params] as const,
    board: ['staff', 'board'] as const,
    dashboard: (range: string) => ['staff', 'dashboard', range] as const,
  },
  admin: {
    all: ['admin'] as const,
    menuItems: (params: Record<string, unknown>) => ['admin', 'menu-items', params] as const,
    menuItem: (id: number) => ['admin', 'menu-item', id] as const,
    categories: ['admin', 'categories'] as const,
    users: (params: Record<string, unknown>) => ['admin', 'users', params] as const,
  },
};
