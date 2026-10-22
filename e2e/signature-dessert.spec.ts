import { expect, test, type Page } from '@playwright/test';
import { visit } from './support';

const section = (page: Page) => page.getByTestId('signature-dessert');

/** Scrolls to a point of the pinned sequence (0 = pin start, 1 = pin end). */
async function scrollThrough(page: Page, progress: number) {
  await page.evaluate((value) => {
    const element = document.querySelector('#signature')!;
    const spacer = element.closest('.pin-spacer') ?? element;
    const top = spacer.getBoundingClientRect().top + window.scrollY;
    const length = spacer.getBoundingClientRect().height - window.innerHeight;
    window.scrollTo(0, top + Math.max(0, length) * value);
  }, progress);
}

test.describe('signature dessert', () => {
  test('the cake is assembled as you scroll, and taken apart again when you scroll back', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await visit(page, '/');
    await expect(section(page).getByRole('heading', { name: /Built layer/ })).toBeVisible();
    await scrollThrough(page, 0);
    // three.js loads as the section approaches and renders into a canvas.
    await expect(section(page)).toHaveAttribute('data-scene', 'ready', { timeout: 20_000 });
    await expect(section(page).locator('canvas')).toHaveCount(1);
    await expect(section(page)).toHaveAttribute('data-active-step', 'base');

    for (const [progress, step] of [
      [0.2, 'cream'],
      [0.45, 'layers'],
      [0.72, 'cherry'],
      [0.97, 'reveal'],
    ] as const) {
      await scrollThrough(page, progress);
      await expect(section(page)).toHaveAttribute('data-active-step', step);
    }
    await expect(
      section(page).getByRole('listitem').filter({ hasText: 'The reveal' }),
    ).toHaveAttribute('aria-current', 'step');

    // Scrolling back reverses the sequence.
    await scrollThrough(page, 0.2);
    await expect(section(page)).toHaveAttribute('data-active-step', 'cream');
    expect(errors).toEqual([]);
  });

  test('its call to action opens the real dish', async ({ page }) => {
    await visit(page, '/');
    await section(page)
      .getByRole('link', { name: /Order the Ember Black Forest/ })
      .click();
    await expect(page).toHaveURL(/\/menu\/ember-black-forest-cake$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Ember Black Forest' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Add to cart/ })).toBeEnabled();
  });
});

test.describe('signature dessert with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('shows the finished cake and every step, without pinning the page', async ({ page }) => {
    await visit(page, '/');
    await section(page).scrollIntoViewIfNeeded();
    await expect(section(page)).toHaveAttribute('data-scene', 'ready', { timeout: 20_000 });
    expect(await page.locator('.pin-spacer #signature').count()).toBe(0);
    const steps = section(page).getByRole('listitem');
    await expect(steps).toHaveCount(5);
    for (const text of ['still warm from the oven', 'dropped right on top', 'every forkful']) {
      await expect(section(page).getByText(text)).toBeVisible();
    }
    await expect(section(page).getByText(/Here is how we build it/)).toBeVisible();
  });
});

test.describe('signature dessert on short screens', () => {
  for (const viewport of [
    { width: 1902, height: 620 },
    { width: 1280, height: 600 },
    { width: 1366, height: 768 },
  ]) {
    test(`the copy and its button fit one screen at ${viewport.width}×${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await visit(page, '/');
      for (const progress of [0.02, 0.5, 0.97]) {
        await scrollThrough(page, progress);
        await page.waitForTimeout(1200);
        const fit = await page.evaluate(() => {
          const element = document.querySelector('#signature')!;
          const stage = element.firstElementChild!.getBoundingClientRect();
          const cta = element.querySelector('a[href^="/menu/"]')!.getBoundingClientRect();
          const eyebrow = element.querySelector('.eyebrow')!.getBoundingClientRect();
          const header = document.querySelector('header')!.getBoundingClientRect();
          return {
            ctaInside: cta.bottom <= stage.bottom,
            clearOfHeader: eyebrow.top >= header.bottom,
          };
        });
        expect(fit, `at progress ${progress}`).toEqual({ ctaInside: true, clearOfHeader: true });
      }
    });
  }
});
