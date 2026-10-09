import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { OrderRealtimeEvent } from '@ember-olive/shared';
import { io as connectClient, type Socket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { attachRealtime } from '../src/realtime/socket.js';
import { app, DEMO, resetDatabase } from './helpers.js';

const ORIGIN = 'http://localhost:5173';
let server: http.Server;
let realtime: ReturnType<typeof attachRealtime>;
let url: string;
const sockets: Socket[] = [];

interface Session {
  cookie: string;
  csrfToken: string;
  userId: number;
}

async function login(credentials: { email: string; password: string }): Promise<Session> {
  const response = await request(app).post('/api/v1/auth/login').send(credentials);
  expect(response.status).toBe(200);
  const setCookie = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
  return {
    cookie: setCookie.map((value) => value.split(';')[0]).join('; '),
    csrfToken: String(response.body.data.csrfToken),
    userId: Number(response.body.data.user.id),
  };
}

function connect(session?: Session, origin = ORIGIN) {
  const socket = connectClient(url, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    extraHeaders: { origin, ...(session ? { cookie: session.cookie } : {}) },
  });
  sockets.push(socket);
  return socket;
}

function connected(socket: Socket) {
  return new Promise<Socket>((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function next<T = unknown>(socket: Socket, event: string, timeoutMs = 4_000) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out waiting for "${event}"`)),
      timeoutMs,
    );
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

/** Collects every event a socket receives, to prove that nothing leaked to it. */
function recordEvents(socket: Socket) {
  const received: string[] = [];
  socket.onAny((event: string) => received.push(event));
  return received;
}

async function placeOrder(session: Session) {
  const dish = (await request(app).get('/api/v1/menu/lamb-ragu-pappardelle')).body.data;
  const response = await request(app)
    .post('/api/v1/orders')
    .set('Cookie', session.cookie)
    .set('X-CSRF-Token', session.csrfToken)
    .send({
      items: [
        { menuItemId: dish.id, quantity: 1, optionIds: [dish.optionGroups[0].options[0].id] },
      ],
      contact: { fullName: 'Asha Rao', phone: '+91 90000 00003' },
      delivery: {
        mode: 'new',
        saveAddress: false,
        address: {
          label: 'Home',
          recipientName: 'Asha Rao',
          phone: '+91 90000 00003',
          line1: 'Flat 402, Banyan Residency',
          city: 'Pune',
          state: 'Maharashtra',
          postalCode: '411001',
        },
      },
      paymentMethod: 'CASH_ON_DELIVERY',
      idempotencyKey: crypto.randomUUID(),
    });
  expect(response.status).toBe(201);
  return response.body.data.orderNumber as string;
}

beforeAll(async () => {
  await resetDatabase();
  server = http.createServer(app);
  realtime = attachRealtime(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect();
});

afterAll(async () => {
  await realtime.close();
});

describe('realtime connections', () => {
  it('rejects visitors who are not signed in', async () => {
    await expect(connected(connect())).rejects.toThrow('UNAUTHORIZED');
  });

  it('rejects handshakes from origins that are not allowed', async () => {
    const customer = await login(DEMO.customer);
    await expect(connected(connect(customer, 'https://evil.example'))).rejects.toThrow();
  });

  it('accepts a signed-in user from the web origin', async () => {
    const customer = await login(DEMO.customer);
    const socket = await connected(connect(customer));
    expect(socket.connected).toBe(true);
  });
});

describe('order events', () => {
  it('reaches staff and the owner only, without personal data', async () => {
    const [customer, other, staff] = await Promise.all([
      login(DEMO.customer),
      login(DEMO.otherCustomer),
      login(DEMO.staff),
    ]);
    const [customerSocket, otherSocket, staffSocket] = await Promise.all([
      connected(connect(customer)),
      connected(connect(other)),
      connected(connect(staff)),
    ]);
    const leaked = recordEvents(otherSocket);

    const created = next<OrderRealtimeEvent>(staffSocket, 'order:created');
    const orderNumber = await placeOrder(customer);
    const createdEvent = await created;
    expect(createdEvent.orderNumber).toBe(orderNumber);
    expect(Object.keys(createdEvent).sort()).toEqual([
      'orderNumber',
      'previousStatus',
      'status',
      'updatedAt',
    ]);

    const ownerUpdate = next<OrderRealtimeEvent>(customerSocket, 'order:updated');
    const staffUpdate = next<OrderRealtimeEvent>(staffSocket, 'order:updated');
    const notification = next(customerSocket, 'notification:created');
    const response = await request(app)
      .patch(`/api/v1/admin/orders/${orderNumber}/status`)
      .set('Cookie', staff.cookie)
      .set('X-CSRF-Token', staff.csrfToken)
      .send({ status: 'CONFIRMED' });
    expect(response.status).toBe(200);

    expect(await ownerUpdate).toMatchObject({
      orderNumber,
      status: 'CONFIRMED',
      previousStatus: 'PLACED',
    });
    expect((await staffUpdate).status).toBe('CONFIRMED');
    await notification;

    // Give any stray event time to arrive before asserting that nothing leaked.
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(leaked).toEqual([]);
  });
});

describe('ending sessions', () => {
  it('disconnects the socket when its session signs out', async () => {
    const customer = await login(DEMO.customer);
    const socket = await connected(connect(customer));
    const disconnected = next<string>(socket, 'disconnect');
    const response = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', customer.cookie)
      .set('X-CSRF-Token', customer.csrfToken);
    expect(response.status).toBe(204);
    expect(await disconnected).toBe('io server disconnect');
  });

  it('disconnects every socket of a user an administrator deactivates', async () => {
    const [admin, other] = await Promise.all([login(DEMO.admin), login(DEMO.otherCustomer)]);
    const socket = await connected(connect(other));
    const disconnected = next<string>(socket, 'disconnect');
    const deactivate = await request(app)
      .patch(`/api/v1/admin/users/${other.userId}`)
      .set('Cookie', admin.cookie)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);
    expect(await disconnected).toBe('io server disconnect');

    // A deactivated account cannot reconnect with its old cookie.
    await expect(connected(connect(other))).rejects.toThrow('UNAUTHORIZED');
  });
});
