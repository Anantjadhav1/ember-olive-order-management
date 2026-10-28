# Demo walkthrough

A 10-minute tour that shows every major feature. Start MySQL (`npm run db:local:run`) and the
app (`npm run dev`), then open http://localhost:5173. For a clean slate first run
`npm run db:reset` (local development only).

Use two browser windows side by side: a normal window for the customer and a private window
for staff, so they keep separate sessions.

## 1. The landing page (customer window)

1. Scroll the home page: the hero, the marquee and the featured dishes.
2. Keep scrolling into **"Built layer by layer"**. The section pins and the Ember Black Forest
   is assembled in 3D as you scroll: the sponge, the cream pour, the layers and ganache, the
   cherry, then the reveal with a slice pulled out. Scroll back up and it comes apart again.
3. Point out the "Our story" chapters and the visit section further down.

## 2. Menu and dish customisation

1. Open **Menu**. Filter **Vegan**, search "pizza", sort by price. Filters live in the URL, so
   refreshing or sharing keeps them.
2. Open **Margherita DOP**: the photo morphs from the card into the page (view transition).
3. Choose a size and add-ons; the price updates. Add it to the cart. The cart badge bumps and
   a toast offers "View cart".

## 3. Cart and checkout

1. Open the cart: totals come from the server (`/cart/quote`), not the browser.
2. Apply the promo code **WELCOME10** (then try **FIREFRIDAY**, which is expired).
3. **Continue to checkout**. You are asked to sign in and brought back afterwards. Use
   `guest@ember-olive.test` / `EmberGuest#2026` (local demo account).
4. Choose a saved address and **Cash on delivery**. The page says clearly that this is a demo
   checkout and no card details are ever requested. Review and **Place order**.
5. The success page shows the order number. Open **Track your order**.

## 4. The kitchen, live (staff window)

1. In the private window sign in as `staff@ember-olive.test` / `EmberStaff#2026`. You land on
   the operations dashboard (no revenue figures for staff).
2. Open **Kitchen board**: the new order is in **New**. The badge at the top reads **Live**.
3. Click **Confirm order**. In the customer window the tracking page changes to
   "Order confirmed" without a refresh, and a toast and notification appear.
4. Move it through **Start preparing → Mark ready → Hand to rider → Mark delivered** and watch
   the customer's timeline follow.
5. Try the **Orders** page: filter by status, search by order number, open the detail panel
   with the full history and who made each change.

## 5. Administration

1. Sign out and sign in as `admin@ember-olive.test` / `EmberAdmin#2026`.
2. The **Dashboard** now includes revenue and average order value, a 7/30-day chart (with
   "View as table") and popular dishes.
3. **Menu**: mark a dish **sold out**. In the customer window that dish now shows "Sold out
   today" and cannot be added; even a hand-made API request is refused.
4. Edit a dish: change its price (try an invalid one like `3.999` to see validation), its
   options or its photo. Put the dish back on the menu.
5. **Categories** and **Team**: change a customer to staff, or deactivate an account. Their
   open sessions are signed out immediately.

## 6. Security and quality talking points

- Open `/admin` as a customer: you are redirected with a notice; the API also returns 403.
- Every page passes automated accessibility checks (axe, WCAG 2.2 AA); try keyboard-only
  navigation and the "Skip to content" link.
- Turn on "reduce motion" in the OS: animations stop, and the dessert shows as a still.
- `npm test` and `npm run test:e2e` run 150+ unit, API and end-to-end tests; the Postman
  collection in `postman/` replays the API story (28 requests, 38 assertions).
- `GET /api/v1/openapi.json` (or `docs/openapi.json`) describes all 42 operations.
