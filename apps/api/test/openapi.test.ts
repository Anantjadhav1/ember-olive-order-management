import { readFile } from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildOpenApi } from '../src/docs/openapi.js';
import { app } from './helpers.js';

const spec = buildOpenApi();
const SAMPLE: Record<string, string> = {
  id: '1',
  slug: 'margherita-dop',
  orderNumber: 'EO-ZZZZ99',
};

describe('OpenAPI description', () => {
  it('is served by the API', async () => {
    const response = await request(app).get('/api/v1/openapi.json');
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.1.0');
  });

  it('matches the committed docs/openapi.json (run npm run docs:openapi)', async () => {
    const committed = JSON.parse(
      await readFile(path.resolve(import.meta.dirname, '../../../docs/openapi.json'), 'utf8'),
    );
    expect(committed).toEqual(JSON.parse(JSON.stringify(spec)));
  });

  it('documents only routes that exist', async () => {
    const missing: string[] = [];
    for (const [route, operations] of Object.entries(spec.paths)) {
      const url = `/api/v1${route.replace(/\{(\w+)\}/g, (_, name: string) => SAMPLE[name] ?? 'x')}`;
      for (const method of Object.keys(operations) as Array<'get' | 'post' | 'patch' | 'delete'>) {
        const response = await request(app)[method](url).send({});
        if (response.body?.error?.code === 'ROUTE_NOT_FOUND') missing.push(`${method} ${route}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
