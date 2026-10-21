import AxeBuilder from '@axe-core/playwright';
import { expect, type Browser, type Page } from '@playwright/test';

/**
 * Seeded demo accounts. They exist only in the local/CI test database and are documented
 * in the README as non-production credentials.
 */
export const DEMO = {
  admin: { email: 'admin@ember-olive.test', password: 'EmberAdmin#2026' },
  staff: { email: 'staff@ember-olive.test', password: 'EmberStaff#2026' },
  customer: { email: 'guest@ember-olive.test', password: 'EmberGuest#2026' },
} as const;

type Credentials = (typeof DEMO)[keyof typeof DEMO];

/** Navigates and waits until React has hydrated, so clicks are never lost to SSR markup. */
export async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
}

/** Signs in through the real login form. `path` may carry a ?redirect=… target. */
export async function signIn(page: Page, who: Credentials, path = '/account/login') {
  await visit(page, path);
  await page.getByLabel('Email').fill(who.email);
  await page.getByLabel('Password').fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/account\/login/);
}

/** A separate browser context (its own cookies), signed in as `who`. */
export async function signedInPage(browser: Browser, who: Credentials, path?: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, who, path);
  return page;
}

/** Runs axe and fails on serious or critical WCAG 2.x A/AA violations. */
export async function expectNoSeriousA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    }));
  expect(serious, `${page.url()} has accessibility violations`).toEqual([]);
}

/** True when the page scrolls sideways (content wider than the viewport). */
export function hasHorizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
}
