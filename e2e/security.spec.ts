import { expect, test } from '@playwright/test';
import { DEMO, signIn, visit } from './support';

test.describe('security', () => {
  test('pages are served with a strict, nonce-based CSP that the app never violates', async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
    });

    const response = await page.goto('/');
    const headers = response?.headers() ?? {};
    const csp = headers['content-security-policy'] ?? '';
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();

    // Each response gets a fresh nonce.
    const second = await page.request.get('/');
    expect(second.headers()['content-security-policy']).not.toBe(csp);

    await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
    await visit(page, '/menu');
    expect(violations).toEqual([]);
  });

  test('the session cookie is HttpOnly and SameSite, and no token reaches web storage', async ({
    page,
    context,
  }) => {
    await signIn(page, DEMO.customer);
    const cookies = await context.cookies();
    const session = cookies.find((cookie) => cookie.name.includes('sid'));
    expect(session, 'session cookie').toBeDefined();
    expect(session?.httpOnly).toBe(true);
    expect(session?.sameSite).toBe('Lax');

    const stored = await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    );
    expect(stored).not.toMatch(/csrf|token|password|eo.sid/i);
  });

  test('API errors never leak internals', async ({ page }) => {
    const response = await page.request.post('/api/v1/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      data: '{"email": ',
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe('INVALID_JSON');
    expect(JSON.stringify(body)).not.toMatch(/at \w+ \(|node_modules|stack/i);
  });
});
