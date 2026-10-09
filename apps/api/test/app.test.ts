import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('HTTP foundation', () => {
  it('answers unknown endpoints with a JSON 404', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({ code: 'ROUTE_NOT_FOUND' });
    expect(response.body.error.requestId).toBeTruthy();
  });

  it('sets security headers and hides the framework', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('only allows configured browser origins via CORS', async () => {
    const allowed = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const blocked = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'https://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('echoes a safe request id and rejects malformed JSON', async () => {
    const response = await request(app)
      .post('/api/v1/does-not-exist')
      .set('X-Request-Id', 'test-request-0001')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(response.status).toBe(400);
    expect(response.headers['x-request-id']).toBe('test-request-0001');
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});
