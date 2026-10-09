import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool, select } from '../src/db/pool.js';
import { app, DEMO, resetDatabase, signIn } from './helpers.js';

beforeAll(() => resetDatabase());
afterAll(() => pool.end());

const newCustomer = {
  fullName: 'Priya Desai',
  email: 'Priya.Desai@Example.com',
  password: 'olive-and-fire-9',
};

describe('registration', () => {
  it('creates a customer account, hashes the password and signs the user in', async () => {
    const agent = request.agent(app);
    const response = await agent.post('/api/v1/auth/register').send(newCustomer);
    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({
      email: 'priya.desai@example.com',
      role: 'CUSTOMER',
    });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.body.data.csrfToken).toEqual(expect.any(String));

    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toContain('eo.sid=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    const [row] = await select<{ password_hash: string }>(
      pool,
      'SELECT password_hash FROM users WHERE email = ?',
      ['priya.desai@example.com'],
    );
    expect(row?.password_hash).toMatch(/^\$argon2id\$/);

    const session = await agent.get('/api/v1/auth/session');
    expect(session.body.data.user.email).toBe('priya.desai@example.com');
  });

  it('rejects a duplicate email with 409', async () => {
    const response = await request(app).post('/api/v1/auth/register').send(newCustomer);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('returns field-level validation errors', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'A', email: 'not-an-email', password: 'short' });
    expect(response.status).toBe(422);
    const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
    expect(paths).toEqual(expect.arrayContaining(['fullName', 'email', 'password']));
  });

  it('ignores attempts to self-assign a privileged role', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...newCustomer, email: 'sneaky@example.com', role: 'ADMIN' });
    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('CUSTOMER');
  });
});

describe('login and sessions', () => {
  it('signs in with valid credentials and rotates the session id', async () => {
    const agent = request.agent(app);
    const first = await agent.post('/api/v1/auth/login').send(DEMO.customer);
    expect(first.status).toBe(200);
    const firstCookie = String(first.headers['set-cookie']);
    const second = await agent.post('/api/v1/auth/login').send(DEMO.customer);
    expect(String(second.headers['set-cookie'])).not.toBe(firstCookie);
  });

  it('uses one generic message for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: DEMO.customer.email, password: 'wrong-password-1' });
    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password-1' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('reports no user for anonymous sessions', async () => {
    const response = await request(app).get('/api/v1/auth/session');
    expect(response.body.data).toEqual({ user: null, csrfToken: null });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('logs out and invalidates the session', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const logout = await agent.post('/api/v1/auth/logout').set('X-CSRF-Token', csrfToken);
    expect(logout.status).toBe(204);
    const session = await agent.get('/api/v1/auth/session');
    expect(session.body.data.user).toBeNull();
  });
});

describe('CSRF protection', () => {
  it('rejects authenticated writes without the CSRF token', async () => {
    const { agent } = await signIn(DEMO.customer);
    const response = await agent
      .patch('/api/v1/users/me')
      .send({ fullName: 'Asha R', phone: null });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });

  it('accepts authenticated writes with the CSRF token', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const response = await agent
      .patch('/api/v1/users/me')
      .set('X-CSRF-Token', csrfToken)
      .send({ fullName: 'Asha Rao', phone: '+91 90000 00003' });
    expect(response.status).toBe(200);
  });

  it('rejects state-changing requests from a foreign origin, even for login', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .send(DEMO.customer);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_ORIGIN');
  });

  it('allows the configured web origin', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send(DEMO.customer);
    expect(response.status).toBe(200);
  });
});
