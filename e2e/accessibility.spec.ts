import { expect, test } from '@playwright/test';
import {
  DEMO,
  expectNoSeriousA11yViolations,
  hasHorizontalOverflow,
  signIn,
  visit,
} from './support';

const PUBLIC_PAGES = [
  '/',
  '/menu',
  '/menu/margherita-dop',
  '/cart',
  '/account/login',
  '/account/register',
];

test.describe('accessibility (axe, WCAG 2.2 AA)', () => {
  for (const path of PUBLIC_PAGES) {
    test(`public page ${path}`, async ({ page }) => {
      await visit(page, path);
      await expectNoSeriousA11yViolations(page);
    });
  }

  test('a missing page has a real 404 and a way back', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /menu|home/i }).first()).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });

  test('signed-in customer pages', async ({ page }) => {
    await signIn(page, DEMO.customer);
    for (const path of ['/account/orders', '/account/profile']) {
      await visit(page, path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    }
  });

  test('operations pages', async ({ page }) => {
    await signIn(page, DEMO.admin);
    for (const path of [
      '/admin',
      '/admin/orders',
      '/admin/kitchen',
      '/admin/menu',
      '/admin/team',
    ]) {
      await visit(page, path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    }
  });

  test('keyboard users can skip straight to the content', async ({ page }) => {
    await visit(page, '/menu');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: /skip to (main )?content/i });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });
});

test.describe('responsive layout', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  for (const path of ['/', '/menu', '/menu/margherita-dop', '/cart', '/account/login']) {
    test(`no sideways scrolling at 375px: ${path}`, async ({ page }) => {
      await visit(page, path);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  }

  test('no sideways scrolling at 375px on the operations area', async ({ page }) => {
    await signIn(page, DEMO.admin);
    for (const path of ['/admin', '/admin/orders', '/admin/menu']) {
      await visit(page, path);
      expect(await hasHorizontalOverflow(page), path).toBe(false);
    }
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the landing page shows its content without waiting for animation', async ({ page }) => {
    await visit(page, '/');
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    // Nothing is left hidden for a scroll animation to reveal.
    const hidden = await page.evaluate(
      () =>
        [
          ...document.querySelectorAll('[data-reveal], [data-split-heading], [data-image-reveal]'),
        ].filter((element) => Number(getComputedStyle(element).opacity) < 0.99).length,
    );
    expect(hidden).toBe(0);
    // Smooth scrolling (Lenis) is not started.
    expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(
      false,
    );
  });
});
