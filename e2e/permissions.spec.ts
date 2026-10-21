import { expect, test } from '@playwright/test';
import { DEMO, signIn, visit } from './support';

test.describe('access control', () => {
  test('visitors are sent to sign in, keeping their destination', async ({ page }) => {
    await visit(page, '/admin/orders');
    await expect(page).toHaveURL(/\/account\/login\?redirect=%2Fadmin%2Forders/);
    await visit(page, '/account/orders');
    await expect(page).toHaveURL(/\/account\/login\?redirect=%2Faccount%2Forders/);
  });

  test('customers cannot open the operations area', async ({ page }) => {
    await signIn(page, DEMO.customer);
    await visit(page, '/admin');
    await expect(page).toHaveURL(/\/account\/orders\?denied=1/);
    await expect(
      page.getByRole('status').filter({ hasText: 'only available to restaurant staff' }),
    ).toBeVisible();
  });

  test('staff see operations but not administrator pages', async ({ page }) => {
    await signIn(page, DEMO.staff);
    await expect(page).toHaveURL(/\/admin$/);
    const nav = page.getByRole('navigation', { name: /operations/i });
    await expect(nav.getByRole('link', { name: 'Kitchen board' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Team' })).toHaveCount(0);

    await visit(page, '/admin/team');
    await expect(page).toHaveURL(/\/admin$/);
  });

  test('the API enforces roles regardless of what the interface shows', async ({ page }) => {
    // Anonymous.
    expect((await page.request.get('/api/v1/admin/orders')).status()).toBe(401);

    // Customer session.
    await signIn(page, DEMO.customer);
    expect((await page.request.get('/api/v1/admin/orders')).status()).toBe(403);
    expect((await page.request.get('/api/v1/admin/dashboard')).status()).toBe(403);
  });

  test('staff cannot reach administrator endpoints or revenue', async ({ page }) => {
    await signIn(page, DEMO.staff);
    expect((await page.request.get('/api/v1/admin/users')).status()).toBe(403);
    const dashboard = await page.request.get('/api/v1/admin/dashboard?range=7d');
    expect(dashboard.status()).toBe(200);
    const body = await dashboard.json();
    expect(body.data.kpis.revenueInRangeMinor).toBeNull();
  });

  test('state-changing requests without a CSRF token are rejected', async ({ page }) => {
    await signIn(page, DEMO.staff);
    const response = await page.request.patch('/api/v1/admin/menu-items/1/availability', {
      data: { isAvailable: false },
    });
    expect(response.status()).toBe(403);
  });
});
