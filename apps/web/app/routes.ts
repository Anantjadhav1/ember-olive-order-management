import { type RouteConfig, index, layout, prefix, route } from '@react-router/dev/routes';

export default [
  // Public site and customer journey (header, footer, cart drawer).
  layout('routes/site/layout.tsx', [
    index('routes/site/home.tsx'),
    route('menu', 'routes/site/menu.tsx'),
    route('menu/:slug', 'routes/site/menu-item.tsx'),
    route('cart', 'routes/site/cart.tsx'),
    route('checkout', 'routes/site/checkout.tsx'),
    route('order-success/:orderId', 'routes/site/order-success.tsx'),
    route('track-order/:orderId', 'routes/site/track-order.tsx'),
    route('account/login', 'routes/site/account/login.tsx'),
    route('account/register', 'routes/site/account/register.tsx'),
    layout('routes/site/account/layout.tsx', [
      route('account/orders', 'routes/site/account/orders.tsx'),
      route('account/profile', 'routes/site/account/profile.tsx'),
    ]),
  ]),

  // Staff and administrator workspace: a separate shell with its own navigation.
  ...prefix('admin', [
    layout('routes/admin/layout.tsx', [
      index('routes/admin/dashboard.tsx'),
      route('orders', 'routes/admin/orders.tsx'),
      route('kitchen', 'routes/admin/kitchen.tsx'),
      route('menu', 'routes/admin/menu.tsx'),
      route('menu/new', 'routes/admin/menu-edit.tsx', { id: 'admin-menu-new' }),
      route('menu/:id', 'routes/admin/menu-edit.tsx', { id: 'admin-menu-edit' }),
      route('categories', 'routes/admin/categories.tsx'),
      route('team', 'routes/admin/team.tsx'),
    ]),
  ]),

  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
