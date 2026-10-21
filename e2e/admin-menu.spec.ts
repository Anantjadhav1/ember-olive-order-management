import { expect, test } from '@playwright/test';
import { DEMO, signedInPage, visit } from './support';

const DISH = { name: 'Margherita DOP', slug: 'margherita-dop' };

test.describe('menu availability', () => {
  test('an administrator marks a dish sold out and the public menu follows', async ({
    page,
    browser,
  }) => {
    const admin = await signedInPage(browser, DEMO.admin, '/account/login?redirect=/admin/menu');
    await expect(admin).toHaveURL(/\/admin\/menu/);
    await admin.getByLabel('Search dishes').fill(DISH.name);

    const toSoldOut = admin.getByRole('switch', { name: `${DISH.name} is available` });
    await toSoldOut.click();
    await expect(admin.getByText(`${DISH.name} is marked sold out`)).toBeVisible();
    await expect(admin.getByRole('switch', { name: `${DISH.name} is sold out` })).toBeVisible();

    // A customer sees it as sold out and cannot add it.
    await visit(page, `/menu/${DISH.slug}`);
    await expect(page.getByText('Sold out today').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Sold out today/ })).toBeDisabled();

    // Even a hand-made quote is refused by the server.
    const dish = (await (await page.request.get(`/api/v1/menu/${DISH.slug}`)).json()).data;
    const quote = await page.request.post('/api/v1/cart/quote', {
      data: { items: [{ menuItemId: dish.id, quantity: 1, optionIds: [] }] },
    });
    const quoteBody = await quote.json();
    expect(quoteBody.data.canCheckout).toBe(false);

    // Put it back on the menu.
    await admin.getByRole('switch', { name: `${DISH.name} is sold out` }).click();
    await expect(admin.getByText(`${DISH.name} is back on the menu`)).toBeVisible();
    await visit(page, `/menu/${DISH.slug}`);
    await expect(page.getByRole('button', { name: /^Add to cart/ })).toBeEnabled();
    await admin.context().close();
  });
});
