#!/usr/bin/env node
/**
 * Builds the Postman collection and local environment in postman/.
 *   node scripts/postman/build-collection.mjs
 * Run it in Postman ("Run collection") or from a terminal (API running, demo data seeded):
 *   npx newman run postman/ember-olive.postman_collection.json -e postman/ember-olive.local.postman_environment.json
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const json = { key: 'Content-Type', value: 'application/json' };
const csrf = { key: 'X-CSRF-Token', value: '{{csrfToken}}' };

const expectStatus = (code) =>
  `pm.test('status ${code}', () => pm.response.to.have.status(${code}));`;
const captureCsrf = [
  'const body = pm.response.json();',
  "if (body.data && body.data.csrfToken) pm.collectionVariables.set('csrfToken', body.data.csrfToken);",
];

function req(name, method, url, { body, headers = [], tests = [], description } = {}) {
  const [pathPart, queryPart] = url.split('?');
  return {
    name,
    ...(tests.length
      ? { event: [{ listen: 'test', script: { type: 'text/javascript', exec: tests } }] }
      : {}),
    request: {
      method,
      header: [...(body ? [json] : []), ...headers],
      ...(body ? { body: { mode: 'raw', raw: body, options: { raw: { language: 'json' } } } } : {}),
      url: {
        raw: `{{baseUrl}}${url}`,
        host: ['{{baseUrl}}'],
        path: pathPart.split('/').filter(Boolean),
        ...(queryPart
          ? {
              query: queryPart.split('&').map((pair) => {
                const [key, value] = pair.split('=');
                return { key, value };
              }),
            }
          : {}),
      },
      ...(description ? { description } : {}),
    },
  };
}

const login = (who) =>
  req(`Sign in as ${who}`, 'POST', '/auth/login', {
    body: JSON.stringify({ email: `{{${who}Email}}`, password: `{{${who}Password}}` }, null, 2),
    tests: [
      expectStatus(200),
      ...captureCsrf,
      `pm.test('signed in as ${who}', () => pm.expect(body.data.user.email).to.eql(pm.environment.get('${who}Email')));`,
    ],
    description:
      'Sets the session cookie (Postman keeps it) and stores the CSRF token for later writes.',
  });

const line = '{ "menuItemId": {{menuItemId}}, "quantity": 2, "optionIds": {{optionIds}} }';
const orderBody = [
  '{',
  `  "items": [${line}],`,
  '  "contact": { "fullName": "Asha Rao", "phone": "+91 90000 00003" },',
  '  "delivery": {',
  '    "mode": "new",',
  '    "saveAddress": false,',
  '    "address": {',
  '      "label": "Home",',
  '      "recipientName": "Asha Rao",',
  '      "phone": "+91 90000 00003",',
  '      "line1": "Flat 402, Banyan Residency",',
  '      "city": "Pune",',
  '      "state": "Maharashtra",',
  '      "postalCode": "411001"',
  '    }',
  '  },',
  '  "paymentMethod": "CASH_ON_DELIVERY",',
  '  "idempotencyKey": "{{$guid}}"',
  '}',
].join('\n');

const collection = {
  info: {
    name: 'EMBER & OLIVE API',
    description:
      'Walks the main journeys of the EMBER & OLIVE API against the seeded demo data. Run the folders in order. ' +
      'Postman keeps the session cookie; authenticated writes send X-CSRF-Token, captured at sign-in. ' +
      'Full reference: docs/api.md and docs/openapi.json (also served at /api/v1/openapi.json).',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'csrfToken', value: '' },
    { key: 'menuItemId', value: '' },
    { key: 'optionIds', value: '[]' },
    { key: 'orderNumber', value: '' },
  ],
  item: [
    {
      name: '1. System',
      item: [
        req('Health', 'GET', '/health', {
          tests: [
            expectStatus(200),
            "pm.test('database up', () => pm.expect(pm.response.json().data.database).to.eql('up'));",
          ],
        }),
        req('Public config', 'GET', '/config', { tests: [expectStatus(200)] }),
        req('OpenAPI description', 'GET', '/openapi.json', { tests: [expectStatus(200)] }),
      ],
    },
    {
      name: '2. Menu and cart',
      item: [
        req('Categories', 'GET', '/categories', { tests: [expectStatus(200)] }),
        req('Search the menu', 'GET', '/menu?diet=vegetarian&sort=popular&pageSize=12', {
          tests: [
            expectStatus(200),
            "pm.test('paginated', () => pm.expect(pm.response.json().meta.total).to.be.above(0));",
          ],
        }),
        req('Dish detail', 'GET', '/menu/{{dishSlug}}', {
          tests: [
            expectStatus(200),
            'const dish = pm.response.json().data;',
            "pm.collectionVariables.set('menuItemId', dish.id);",
            '// The default (or first) option of every required group.',
            'const optionIds = dish.optionGroups.filter((g) => g.isRequired).map((g) => (g.options.find((o) => o.isDefault) || g.options[0]).id);',
            "pm.collectionVariables.set('optionIds', JSON.stringify(optionIds));",
          ],
        }),
        req('Price a cart', 'POST', '/cart/quote', {
          body: `{\n  "items": [${line}],\n  "promoCode": "WELCOME10"\n}`,
          tests: [
            expectStatus(200),
            "pm.test('can check out', () => pm.expect(pm.response.json().data.canCheckout).to.eql(true));",
          ],
          description: 'Server-side pricing with a promo code. Amounts are in paise.',
        }),
      ],
    },
    {
      name: '3. Customer',
      item: [
        login('customer'),
        req('My profile', 'GET', '/users/me', { tests: [expectStatus(200)] }),
        req('My addresses', 'GET', '/users/me/addresses', { tests: [expectStatus(200)] }),
        req('Place an order (demo payment)', 'POST', '/orders', {
          headers: [csrf],
          body: orderBody,
          tests: [
            expectStatus(201),
            'const order = pm.response.json().data;',
            "pm.collectionVariables.set('orderNumber', order.orderNumber);",
            "pm.test('placed', () => pm.expect(order.status).to.eql('PLACED'));",
          ],
          description:
            'Demo checkout only: there is no card data anywhere in this API. A retry with the same idempotencyKey returns the same order.',
        }),
        req('My orders', 'GET', '/orders?page=1&pageSize=10', { tests: [expectStatus(200)] }),
        req('Track the order', 'GET', '/orders/{{orderNumber}}', {
          tests: [
            expectStatus(200),
            "pm.test('can still cancel', () => pm.expect(pm.response.json().data.allowedTransitions).to.include('CANCELLED'));",
          ],
        }),
        req('Notifications', 'GET', '/notifications?limit=5', { tests: [expectStatus(200)] }),
        req('Back office is refused', 'GET', '/admin/orders', { tests: [expectStatus(403)] }),
      ],
    },
    {
      name: '4. Staff',
      item: [
        login('staff'),
        req('Kitchen board', 'GET', '/admin/orders/board', { tests: [expectStatus(200)] }),
        req('Confirm the order', 'PATCH', '/admin/orders/{{orderNumber}}/status', {
          headers: [csrf],
          body: '{ "status": "CONFIRMED" }',
          tests: [
            expectStatus(200),
            "pm.test('confirmed', () => pm.expect(pm.response.json().data.status).to.eql('CONFIRMED'));",
          ],
        }),
        req('Skipping a step is refused', 'PATCH', '/admin/orders/{{orderNumber}}/status', {
          headers: [csrf],
          body: '{ "status": "DELIVERED" }',
          tests: [expectStatus(409)],
        }),
        req('Dashboard hides revenue from staff', 'GET', '/admin/dashboard?range=7d', {
          tests: [
            expectStatus(200),
            "pm.test('no revenue', () => pm.expect(pm.response.json().data.kpis.revenueInRangeMinor).to.eql(null));",
          ],
        }),
        req('Team list is admin-only', 'GET', '/admin/users', { tests: [expectStatus(403)] }),
      ],
    },
    {
      name: '5. Administrator',
      item: [
        login('admin'),
        req('Dashboard with revenue', 'GET', '/admin/dashboard?range=30d', {
          tests: [expectStatus(200)],
        }),
        req('Mark the dish sold out', 'PATCH', '/admin/menu-items/{{menuItemId}}/availability', {
          headers: [csrf],
          body: '{ "isAvailable": false }',
          tests: [expectStatus(200)],
        }),
        req('Put it back on the menu', 'PATCH', '/admin/menu-items/{{menuItemId}}/availability', {
          headers: [csrf],
          body: '{ "isAvailable": true }',
          tests: [expectStatus(200)],
        }),
        req('Team and customers', 'GET', '/admin/users?page=1', { tests: [expectStatus(200)] }),
        req(
          'A write without the CSRF token is refused',
          'PATCH',
          '/admin/menu-items/{{menuItemId}}/availability',
          { body: '{ "isAvailable": true }', tests: [expectStatus(403)] },
        ),
        req('Sign out', 'POST', '/auth/logout', { headers: [csrf], tests: [expectStatus(204)] }),
      ],
    },
  ],
};

const environment = {
  name: 'EMBER & OLIVE · local',
  values: [
    { key: 'baseUrl', value: 'http://localhost:4000/api/v1', enabled: true },
    { key: 'dishSlug', value: 'margherita-dop', enabled: true },
    // Seeded demo accounts: local development only, published in the README on purpose.
    { key: 'customerEmail', value: 'guest@ember-olive.test', enabled: true },
    { key: 'customerPassword', value: 'EmberGuest#2026', enabled: true },
    { key: 'staffEmail', value: 'staff@ember-olive.test', enabled: true },
    { key: 'staffPassword', value: 'EmberStaff#2026', enabled: true },
    { key: 'adminEmail', value: 'admin@ember-olive.test', enabled: true },
    { key: 'adminPassword', value: 'EmberAdmin#2026', enabled: true },
  ],
  _postman_variable_scope: 'environment',
};

const out = (name) => path.join(root, 'postman', name);
await writeFile(
  out('ember-olive.postman_collection.json'),
  `${JSON.stringify(collection, null, 2)}\n`,
);
await writeFile(
  out('ember-olive.local.postman_environment.json'),
  `${JSON.stringify(environment, null, 2)}\n`,
);
console.log('Wrote postman/ember-olive.postman_collection.json and the local environment');
