import {
  addressInputSchema,
  adminMenuQuerySchema,
  adminUpdateUserSchema,
  availabilitySchema,
  cancelOrderSchema,
  cartQuoteSchema,
  categoryInputSchema,
  changePasswordSchema,
  customerOrdersQuerySchema,
  dashboardQuerySchema,
  loginSchema,
  menuItemInputSchema,
  menuQuerySchema,
  placeOrderSchema,
  registerSchema,
  staffOrdersQuerySchema,
  updateOrderStatusSchema,
  updateProfileSchema,
} from '@ember-olive/shared';
import { z } from 'zod';
import { adminUsersQuerySchema } from '../modules/admin/admin.routes.js';
import { notificationsListQuerySchema } from '../modules/notifications/notifications.routes.js';

/**
 * OpenAPI 3.1 description of the REST API, generated from the same Zod schemas the
 * routes validate with, so request bodies and query parameters cannot drift from the code.
 * Responses are described by their envelope and the DTO name from @ember-olive/shared.
 */

type Access = 'public' | 'signed-in' | 'staff' | 'admin';
type Method = 'get' | 'post' | 'patch' | 'delete';

interface Endpoint {
  method: Method;
  path: string;
  tag: string;
  summary: string;
  access: Access;
  query?: z.ZodType;
  body?: z.ZodType;
  /** Response DTO (inside `{ data }`), or 'none' for 204. */
  returns: string;
  status?: number;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: 'get',
    path: '/health',
    tag: 'System',
    summary: 'Liveness and database status (503 when the database is down)',
    access: 'public',
    returns: '{ status, database, uptimeSeconds, version, timestamp }',
  },
  {
    method: 'get',
    path: '/config',
    tag: 'System',
    summary: 'Public pricing configuration',
    access: 'public',
    returns: 'PublicConfigDto',
  },
  {
    method: 'get',
    path: '/auth/session',
    tag: 'Auth',
    summary: 'Current user and CSRF token',
    access: 'public',
    returns: 'SessionDto',
  },
  {
    method: 'post',
    path: '/auth/register',
    tag: 'Auth',
    summary: 'Create a customer account and sign in',
    access: 'public',
    body: registerSchema,
    returns: 'SessionDto',
    status: 201,
  },
  {
    method: 'post',
    path: '/auth/login',
    tag: 'Auth',
    summary: 'Sign in (rate limited)',
    access: 'public',
    body: loginSchema,
    returns: 'SessionDto',
  },
  {
    method: 'post',
    path: '/auth/logout',
    tag: 'Auth',
    summary: 'Sign out',
    access: 'signed-in',
    returns: 'none',
    status: 204,
  },
  {
    method: 'get',
    path: '/users/me',
    tag: 'Account',
    summary: 'Your profile',
    access: 'signed-in',
    returns: 'UserDto',
  },
  {
    method: 'patch',
    path: '/users/me',
    tag: 'Account',
    summary: 'Update your profile',
    access: 'signed-in',
    body: updateProfileSchema,
    returns: 'UserDto',
  },
  {
    method: 'post',
    path: '/users/me/password',
    tag: 'Account',
    summary: 'Change password (signs out other sessions)',
    access: 'signed-in',
    body: changePasswordSchema,
    returns: '{ csrfToken: string }',
  },
  {
    method: 'get',
    path: '/users/me/addresses',
    tag: 'Account',
    summary: 'Your saved addresses',
    access: 'signed-in',
    returns: 'AddressDto[]',
  },
  {
    method: 'post',
    path: '/users/me/addresses',
    tag: 'Account',
    summary: 'Save an address',
    access: 'signed-in',
    body: addressInputSchema,
    returns: 'AddressDto',
    status: 201,
  },
  {
    method: 'patch',
    path: '/users/me/addresses/{id}',
    tag: 'Account',
    summary: 'Update an address',
    access: 'signed-in',
    body: addressInputSchema,
    returns: 'AddressDto',
  },
  {
    method: 'delete',
    path: '/users/me/addresses/{id}',
    tag: 'Account',
    summary: 'Delete an address',
    access: 'signed-in',
    returns: 'none',
    status: 204,
  },
  {
    method: 'get',
    path: '/categories',
    tag: 'Menu',
    summary: 'Visible categories',
    access: 'public',
    returns: 'CategoryDto[]',
  },
  {
    method: 'get',
    path: '/menu',
    tag: 'Menu',
    summary: 'Search, filter and page the menu',
    access: 'public',
    query: menuQuerySchema,
    returns: 'Paginated<MenuItemSummaryDto>',
  },
  {
    method: 'get',
    path: '/menu/{slug}',
    tag: 'Menu',
    summary: 'Dish detail with option groups',
    access: 'public',
    returns: 'MenuItemDetailDto',
  },
  {
    method: 'post',
    path: '/cart/quote',
    tag: 'Orders',
    summary: 'Price a cart on the server (no side effects)',
    access: 'public',
    body: cartQuoteSchema,
    returns: 'QuoteDto',
  },
  {
    method: 'post',
    path: '/orders',
    tag: 'Orders',
    summary:
      'Place an order (201; a retry with the same idempotencyKey returns 200 and the same order)',
    access: 'signed-in',
    body: placeOrderSchema,
    returns: 'OrderDetailDto',
    status: 201,
  },
  {
    method: 'get',
    path: '/orders',
    tag: 'Orders',
    summary: 'Your orders, newest first',
    access: 'signed-in',
    query: customerOrdersQuerySchema,
    returns: 'Paginated<OrderSummaryDto>',
  },
  {
    method: 'get',
    path: '/orders/{orderNumber}',
    tag: 'Orders',
    summary: 'Order detail (owner or staff; others get 404)',
    access: 'signed-in',
    returns: 'OrderDetailDto',
  },
  {
    method: 'post',
    path: '/orders/{orderNumber}/cancel',
    tag: 'Orders',
    summary: 'Cancel an order (customers only while PLACED)',
    access: 'signed-in',
    body: cancelOrderSchema,
    returns: 'OrderDetailDto',
  },
  {
    method: 'get',
    path: '/notifications',
    tag: 'Notifications',
    summary: 'Recent notifications and unread count',
    access: 'signed-in',
    query: notificationsListQuerySchema,
    returns: '{ items: NotificationDto[], unreadCount: number }',
  },
  {
    method: 'post',
    path: '/notifications/read-all',
    tag: 'Notifications',
    summary: 'Mark all as read',
    access: 'signed-in',
    returns: 'none',
    status: 204,
  },
  {
    method: 'patch',
    path: '/notifications/{id}/read',
    tag: 'Notifications',
    summary: 'Mark one as read',
    access: 'signed-in',
    returns: 'none',
    status: 204,
  },
  {
    method: 'get',
    path: '/admin/dashboard',
    tag: 'Back office',
    summary: 'Operations dashboard (revenue only for admins)',
    access: 'staff',
    query: dashboardQuerySchema,
    returns: 'DashboardDto',
  },
  {
    method: 'get',
    path: '/admin/orders',
    tag: 'Back office',
    summary: 'Order queue with filters',
    access: 'staff',
    query: staffOrdersQuerySchema,
    returns: 'Paginated<OrderSummaryDto>',
  },
  {
    method: 'get',
    path: '/admin/orders/board',
    tag: 'Back office',
    summary: 'Active orders for the kitchen board',
    access: 'staff',
    returns: 'BoardOrder[] (order summary with items, options and notes)',
  },
  {
    method: 'get',
    path: '/admin/orders/{orderNumber}',
    tag: 'Back office',
    summary: 'Order detail with history',
    access: 'staff',
    returns: 'OrderDetailDto',
  },
  {
    method: 'patch',
    path: '/admin/orders/{orderNumber}/status',
    tag: 'Back office',
    summary: 'Advance or cancel an order',
    access: 'staff',
    body: updateOrderStatusSchema,
    returns: 'OrderDetailDto',
  },
  {
    method: 'get',
    path: '/admin/categories',
    tag: 'Back office',
    summary: 'All categories, including hidden',
    access: 'staff',
    returns: 'CategoryDto[]',
  },
  {
    method: 'post',
    path: '/admin/categories',
    tag: 'Back office',
    summary: 'Create a category',
    access: 'admin',
    body: categoryInputSchema,
    returns: 'CategoryDto',
    status: 201,
  },
  {
    method: 'patch',
    path: '/admin/categories/{id}',
    tag: 'Back office',
    summary: 'Update a category',
    access: 'admin',
    body: categoryInputSchema,
    returns: 'CategoryDto',
  },
  {
    method: 'delete',
    path: '/admin/categories/{id}',
    tag: 'Back office',
    summary: 'Delete an empty category',
    access: 'admin',
    returns: 'none',
    status: 204,
  },
  {
    method: 'get',
    path: '/admin/menu-items',
    tag: 'Back office',
    summary: 'Dishes, including archived',
    access: 'staff',
    query: adminMenuQuerySchema,
    returns: 'Paginated<AdminMenuItemDto>',
  },
  {
    method: 'get',
    path: '/admin/menu-items/{id}',
    tag: 'Back office',
    summary: 'Dish detail',
    access: 'staff',
    returns: 'AdminMenuItemDto',
  },
  {
    method: 'post',
    path: '/admin/menu-items',
    tag: 'Back office',
    summary: 'Create a dish with option groups',
    access: 'admin',
    body: menuItemInputSchema,
    returns: 'AdminMenuItemDto',
    status: 201,
  },
  {
    method: 'patch',
    path: '/admin/menu-items/{id}',
    tag: 'Back office',
    summary: 'Update a dish',
    access: 'admin',
    body: menuItemInputSchema,
    returns: 'AdminMenuItemDto',
  },
  {
    method: 'patch',
    path: '/admin/menu-items/{id}/availability',
    tag: 'Back office',
    summary: 'Mark sold out or available',
    access: 'staff',
    body: availabilitySchema,
    returns: 'AdminMenuItemDto',
  },
  {
    method: 'delete',
    path: '/admin/menu-items/{id}',
    tag: 'Back office',
    summary: 'Archive a dish',
    access: 'admin',
    returns: 'none',
    status: 204,
  },
  {
    method: 'post',
    path: '/admin/menu-items/{id}/restore',
    tag: 'Back office',
    summary: 'Restore an archived dish',
    access: 'admin',
    returns: 'AdminMenuItemDto',
  },
  {
    method: 'get',
    path: '/admin/users',
    tag: 'Back office',
    summary: 'People and their roles',
    access: 'admin',
    query: adminUsersQuerySchema,
    returns: 'Paginated<AdminUserDto>',
  },
  {
    method: 'patch',
    path: '/admin/users/{id}',
    tag: 'Back office',
    summary: 'Change role or active flag (409 for yourself)',
    access: 'admin',
    body: adminUpdateUserSchema,
    returns: 'AdminUserDto',
  },
];

const ACCESS_TEXT: Record<Access, string> = {
  public: 'Public.',
  'signed-in': 'Requires a signed-in session (401 otherwise).',
  staff: 'Requires STAFF or ADMIN (401 anonymous, 403 customers).',
  admin: 'Requires ADMIN (403 for staff and customers).',
};

function jsonSchema(schema: z.ZodType) {
  const result = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<
    string,
    unknown
  >;
  delete result.$schema;
  return result;
}

function pathParameters(path: string) {
  return [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({
    name,
    in: 'path',
    required: true,
    schema:
      name === 'id'
        ? { type: 'integer', minimum: 1 }
        : name === 'orderNumber'
          ? { type: 'string', pattern: '^EO-[A-Z0-9]{4,12}$' }
          : { type: 'string' },
  }));
}

function queryParameters(schema: z.ZodType | undefined) {
  if (!schema) return [];
  const object = jsonSchema(schema) as {
    properties?: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  return Object.entries(object.properties ?? {}).map(([name, property]) => ({
    name,
    in: 'query',
    required: object.required?.includes(name) ?? false,
    schema: property,
  }));
}

function successResponse(endpoint: Endpoint) {
  const status = String(endpoint.status ?? 200);
  if (endpoint.returns === 'none') return { [status]: { description: 'No content' } };
  // Paginated lists are `{ data: T[], meta }`, not wrapped in `data`.
  const page = /^Paginated<(\w+)>$/.exec(endpoint.returns);
  if (page) {
    return {
      [status]: {
        description: `\`{ data: ${page[1]}[], meta: PageMeta }\` (types in packages/shared/src/types.ts)`,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['data', 'meta'],
              properties: {
                data: { type: 'array', description: `${page[1]}[]` },
                meta: { $ref: '#/components/schemas/PageMeta' },
              },
            },
          },
        },
      },
    };
  }
  return {
    [status]: {
      description: `\`{ data: ${endpoint.returns} }\` (types in packages/shared/src/types.ts)`,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['data'],
            properties: { data: { description: endpoint.returns } },
          },
        },
      },
    },
  };
}

const errorRef = { $ref: '#/components/responses/Error' };

export function buildOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const endpoint of ENDPOINTS) {
    const isWrite = endpoint.method !== 'get';
    const needsCsrf = isWrite && endpoint.access !== 'public';
    const parameters = [...pathParameters(endpoint.path), ...queryParameters(endpoint.query)];
    if (needsCsrf) parameters.push({ $ref: '#/components/parameters/CsrfToken' } as never);
    paths[endpoint.path] ??= {};
    paths[endpoint.path]![endpoint.method] = {
      tags: [endpoint.tag],
      summary: endpoint.summary,
      description: ACCESS_TEXT[endpoint.access],
      ...(endpoint.access === 'public' ? { security: [] } : {}),
      ...(parameters.length ? { parameters } : {}),
      ...(endpoint.body
        ? {
            requestBody: {
              required: true,
              content: { 'application/json': { schema: jsonSchema(endpoint.body) } },
            },
          }
        : {}),
      responses: {
        ...successResponse(endpoint),
        ...(endpoint.body || endpoint.query ? { '422': errorRef } : {}),
        ...(endpoint.access !== 'public' ? { '401': errorRef } : {}),
        ...(endpoint.access === 'staff' || endpoint.access === 'admin' ? { '403': errorRef } : {}),
        ...(needsCsrf ? { '403': errorRef } : {}),
        default: errorRef,
      },
    };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'EMBER & OLIVE API',
      version: '1.0.0',
      description:
        'REST API for the EMBER & OLIVE restaurant platform. Money is in minor units (paise). ' +
        'Authenticated writes need the X-CSRF-Token returned by /auth/session or /auth/login. ' +
        'Generated from the Zod schemas in @ember-olive/shared (npm run docs:openapi).',
    },
    servers: [{ url: 'http://localhost:4000/api/v1', description: 'Local development' }],
    security: [{ session: [] }],
    tags: ['System', 'Auth', 'Account', 'Menu', 'Orders', 'Notifications', 'Back office'].map(
      (name) => ({ name }),
    ),
    paths,
    components: {
      securitySchemes: {
        session: {
          type: 'apiKey',
          in: 'cookie',
          name: 'eo.sid',
          description: 'HttpOnly session cookie set by /auth/login or /auth/register.',
        },
      },
      parameters: {
        CsrfToken: {
          name: 'X-CSRF-Token',
          in: 'header',
          required: true,
          schema: { type: 'string' },
          description: 'Synchronizer token for this session.',
        },
      },
      schemas: {
        PageMeta: {
          type: 'object',
          required: ['page', 'pageSize', 'total', 'totalPages'],
          properties: {
            page: { type: 'integer' },
            pageSize: { type: 'integer' },
            total: { type: 'integer' },
            totalPages: { type: 'integer' },
          },
        },
      },
      responses: {
        Error: {
          description: 'Error envelope',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['error'],
                properties: {
                  error: {
                    type: 'object',
                    required: ['code', 'message'],
                    properties: {
                      code: {
                        type: 'string',
                        examples: ['VALIDATION_ERROR', 'INVALID_TRANSITION'],
                      },
                      message: { type: 'string' },
                      details: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: { path: { type: 'string' }, message: { type: 'string' } },
                        },
                      },
                      requestId: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

export const OPENAPI_ENDPOINT_COUNT = ENDPOINTS.length;
