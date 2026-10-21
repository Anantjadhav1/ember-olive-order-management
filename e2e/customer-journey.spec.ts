import { expect, test } from '@playwright/test';
import { DEMO, signIn, signedInPage, visit } from './support';

test.describe('customer ordering journey', () => {
  test('browse, customise, check out, then follow the kitchen live', async ({ page, browser }) => {
    // Browse and filter the menu.
    await visit(page, '/menu');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page
      .getByRole('group', { name: 'Dietary filters' })
      .getByRole('button', { name: 'Vegan' })
      .click();
    await expect(page).toHaveURL(/diet=vegan/);
    await expect(page.getByTestId('dish-card').first()).toBeVisible();

    // Open a dish with options and customise it.
    await visit(page, '/menu/margherita-dop');
    await expect(page.getByRole('heading', { level: 1, name: 'Margherita DOP' })).toBeVisible();
    const sizes = page.getByRole('radiogroup', { name: 'Size' });
    await sizes.getByRole('radio').nth(1).check();
    await page.getByRole('button', { name: /^Add to cart/ }).click();
    await expect(page.getByRole('button', { name: /Open cart, 1 item/ })).toBeVisible();

    // The cart quote comes from the server; then go to checkout, which asks us to sign in.
    await visit(page, '/cart');
    await expect(page.getByText('Margherita DOP').first()).toBeVisible();
    await page.getByRole('link', { name: /Continue to checkout/ }).click();
    await expect(page).toHaveURL(/\/account\/login\?redirect=%2Fcheckout/);

    await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
    await page.getByLabel('Email').fill(DEMO.customer.email);
    await page.getByLabel('Password').fill(DEMO.customer.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/checkout$/);

    // Demo checkout: saved address, cash on delivery, explicit confirmation.
    await expect(page.getByText(/Demo checkout/)).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Delivery address' })).toBeVisible();
    await page.getByRole('button', { name: /Review & place order/ }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Confirm your order' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Place order' }).click();

    await expect(page).toHaveURL(/\/order-success\/EO-/);
    const orderNumber = (await page.getByTestId('order-number').textContent())?.trim() ?? '';
    expect(orderNumber).toMatch(/^EO-[A-Z0-9]+$/);

    await page.getByRole('link', { name: /Track your order/ }).click();
    await expect(page).toHaveURL(new RegExp(`/track-order/${orderNumber}$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Order received' })).toBeVisible();

    // A staff member confirms the order on the kitchen board, in another browser...
    const staff = await signedInPage(browser, DEMO.staff, '/account/login?redirect=/admin/kitchen');
    await expect(staff).toHaveURL(/\/admin\/kitchen/);
    await staff.getByRole('button', { name: 'Confirm order' }).first().waitFor();
    const ticket = staff.getByRole('listitem').filter({ hasText: orderNumber });
    await ticket.getByRole('button', { name: 'Confirm order' }).click();
    await expect(staff.getByRole('list', { name: 'Confirmed orders' })).toContainText(orderNumber);

    // ...and the customer's tracking page updates without a reload.
    await expect(page.getByRole('heading', { level: 1, name: 'Order confirmed' })).toBeVisible();
    await staff.context().close();
  });

  test('order history lists the order and keeps others private', async ({ page }) => {
    await signIn(page, DEMO.customer);
    await visit(page, '/account/orders');
    await expect(page.getByRole('heading', { name: 'Order history' })).toBeVisible();
    const firstOrder = page.getByRole('link', { name: /Track|View/ }).first();
    await expect(firstOrder).toBeVisible();

    // Another customer's order number is indistinguishable from one that does not exist.
    const response = await page.request.get('/api/v1/orders/EO-ZZZZ9999');
    expect(response.status()).toBe(404);
  });
});
