# Storefront Cart and Checkout

How the cart and checkout in the storefront (`apps/storefront`) work after Phase 8, how Stripe is wired in, how to set it up locally and what has and has not been verified. This describes only what is implemented.

## Architecture

The storefront uses Medusa's real cart, shipping, promotion, payment and order APIs. Nothing about payment is simulated: an order exists only when Medusa completes a cart.

- **Cart.** A Medusa cart whose id is kept in a cookie. `src/lib/data/cart.ts` (server code) wraps the Store API; `src/lib/data/checkout-actions.ts` holds the server actions the UI calls (`placeOrderAction`, `applyPromotionAction`, `removePromotionAction`, `setShippingMethodAction`, `startPaymentAction`, `updateLineAction`, `removeLineAction`, `addLineAction`). The cart drawer, cart page and checkout all read the same cart.
- **Checkout steps.** Address, delivery (shipping option), payment, review. The components are in `src/modules/checkout/**`.
- **Payment.** Card payments through Stripe, using Medusa's `payment-stripe` provider (provider id `pp_stripe_stripe`) and Stripe's Payment Element in the storefront.
- **Order.** The place-order button completes the cart through Medusa after Stripe confirms the payment, then redirects to `/order/<id>/confirmed`.

### Stripe on the backend

`apps/backend/src/config/payment-providers.ts` builds the Payment module entry used by `apps/backend/medusa-config.ts`.

- **Registered only when `STRIPE_API_KEY` is set and not blank.** Without it, `buildPaymentModule` returns null and the backend boots with Medusa's default payment module, so the backend starts without keys.
- **Providers merge.** The Payment module always registers `pp_system_default` itself; a `providers` list only adds to it. The config therefore lists only Stripe and does not re-declare the system provider. (The Fulfillment module in the same file behaves differently and does re-declare its manual provider; see the comment in `medusa-config.ts`. The Phase 8 plan assumed payment worked like that too, and Task 1 found it does not.)
- **Capture is automatic** (`capture: true`). Nothing in the backend captures authorised payments, and authorisations expire, so Stripe captures at once.
- **Webhook.** `POST /hooks/payment/stripe_stripe`, signed with `STRIPE_WEBHOOK_SECRET`. A missing secret stays undefined and the Stripe provider warns about it itself.
- **Region link.** The provider row appears only after a boot with the key set. `src/scripts/setup-stripe-payments.ts` then links `pp_stripe_stripe` to the "United States" region and keeps every provider the region already has. It is safe to re-run and prints no env values.

### Card-only sessions

`startPaymentAction` sends `data: { payment_method_types: ["card"] }` with the session request, so the Stripe PaymentIntent offers cards only. Without it Stripe would offer every method enabled in the dashboard, including delayed ones (bank debits, buy now pay later) that would let Medusa complete an order before the money arrived.

The return from a redirect (3-D Secure, for example) is also strict. `src/app/api/payment-return/route.ts` verifies the PaymentIntent id and client secret against the cart's payment session, sets the cart cookie, and then:

| `redirect_status` | What happens |
| --- | --- |
| `succeeded` | `placeOrderAction` completes the cart and redirects to the confirmation |
| `processing` | Back to `/checkout?step=payment&redirect_status=processing` with the "processing" text; the cart is left alone and the webhook completes it when the money arrives |
| anything else, or missing | Back to the payment step with `redirect_status=failed` |

A failed verification goes to `/cart?error=payment_failed`; a cart that did not turn into an order goes to `/cart?error=order_failed`. Only the normalised status is forwarded, never the client secret or intent id, and the cart page never echoes the query value.

### What the storefront offers

`src/lib/util/payment-providers.ts`: `listSelectableProviders` keeps only providers whose id starts with `pp_stripe_` or `pp_medusa-`. **The storefront never offers `pp_system_default`**, and `startPaymentAction` refuses any other provider id with the `payment_unavailable` text. When no provider is selectable (no Stripe key, or the region is not linked yet) the payment step shows "Card payments are not available right now. Please try again later." with no payment option and no place-order button.

## Environment variables

| Variable | Where | Meaning |
| --- | --- | --- |
| `STRIPE_API_KEY` | backend only | Stripe secret key (`sk_test_...` in test mode). Its presence registers the provider. It must be the secret key, never a `pk_` publishable key |
| `STRIPE_WEBHOOK_SECRET` | backend only | Webhook signing secret (`whsec_...`) |
| `NEXT_PUBLIC_STRIPE_KEY` | storefront | Stripe publishable key (`pk_test_...`). Public by design; it is bundled into the browser, so rebuild the storefront after changing it |
| `MANUAL_PAYMENT_SALES_CHANNELS` | backend, optional | Comma-separated sales channel names (case-insensitive) or ids allowed to use `pp_system_default`. Empty means `Point of Sale`. Pinning by id is recommended |

Neither backend variable has a `NEXT_PUBLIC_` copy. Do not add one. Real values belong only in the untracked env files and the host's secret store.

Documented in `apps/backend/.env.template` (`STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `MANUAL_PAYMENT_SALES_CHANNELS`), `apps/storefront/.env.template` (`NEXT_PUBLIC_STRIPE_KEY`) and `deploy/.env.example` (all four). `deploy/docker-compose.yml` passes the three backend variables to the backend (all optional, default empty) and `NEXT_PUBLIC_STRIPE_KEY` to the storefront build and runtime.

## Setting up Stripe locally

You need a Stripe account in test mode. These steps need the owner's own test keys.

1. Put the test keys in `apps/backend/.env`: `STRIPE_API_KEY=sk_test_...`. For the webhook secret see step 5.
2. Restart the backend. The Stripe provider row is created on boot; the script in step 3 does nothing until it exists.
3. Link Stripe to the region (from `apps/backend`):
   ```
   npx medusa exec ./src/scripts/setup-stripe-payments.ts
   ```
   It prints "Linked pp_stripe_stripe to region ..." or "already linked". If it says Stripe is not registered yet, the key is missing or the backend has not been restarted since it was set.
4. In the Stripe dashboard (payment methods settings) enable Cards only. The storefront already requests cards only; this is belt and braces.
5. Forward webhooks and copy the `whsec_` value it prints into `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env`, then restart the backend:
   ```
   stripe listen --forward-to localhost:9000/hooks/payment/stripe_stripe
   ```
6. Put the publishable key in `apps/storefront/.env` as `NEXT_PUBLIC_STRIPE_KEY=pk_test_...` and rebuild or restart the storefront **after** the script has run. A storefront built before then has no key (or no linked region) baked in.

Stripe test cards (any future expiry, any CVC):

| Card | Result |
| --- | --- |
| `4242 4242 4242 4242` | Succeeds |
| `4000 0000 0000 0002` | Declined |
| `4000 0025 0000 3155` | Requires 3-D Secure authentication |

## The `pp_system_default` guard

`pp_system_default` is Medusa's manual provider: a payment session for it is authorised at once, with no money taken.

**The hole.** Before this phase, anyone holding the storefront's (public) publishable key could call the Store API, create a `pp_system_default` payment session on their cart and complete it, producing an order whose payment shows authorised but was never paid. This predates Phase 8; the storefront UI never offered it, but the API accepted it. An earlier note in the ledger claimed the fix was to unlink `pp_system_default` from the region once Stripe was live. That was wrong and was corrected by the final review: the POS app legitimately uses `pp_system_default` through the Store API with its own publishable key (`apps/pos/index.html`), and its sales channel is named "Point of Sale". Unlinking the provider would break POS sales, so **do not unlink it from the region**.

**The guard.** `apps/backend/src/api/store/payment-collections/manual-payment-guard.ts` is middleware registered in `apps/backend/src/api/middlewares.ts` for `POST /store/payment-collections/:id/payment-sessions`; the decision is the pure function in `apps/backend/src/config/manual-payment.ts`.

- Only requests whose `provider_id` is `pp_system_default` are inspected. Every other provider (Stripe) passes straight through with no lookup.
- The guard looks up the cart behind the payment collection and checks that cart's sales channel (not just the publishable key context) against the allow-list: `MANUAL_PAYMENT_SALES_CHANNELS`, or `Point of Sale` when unset. A channel matches by id exactly or by name ignoring case.
- A cart that cannot be resolved, or a lookup that throws, is rejected.
- A rejection is an HTTP 400 with the text "Manual payment is not available for this sales channel."
- The environment variable is read on every request, so changing it needs no code change (a backend restart is how env changes reach the process).

Matching by name is a convenience. Because a channel could be renamed, set `MANUAL_PAYMENT_SALES_CHANNELS` to the POS channel's id in production.

**Long-term recommendation.** Move POS sales to admin draft orders, which seller-hub already uses, and then the manual provider can be removed from the Store API path altogether.

## Errors

Server actions in `checkout-actions.ts` return `{ ok: true }` or `{ ok: false, code, error }` instead of throwing, because Next.js masks the message of any error thrown from a server action in production. Every text a shopper sees comes from `CHECKOUT_ERROR_MESSAGES` in `src/lib/util/checkout-errors.ts`; no backend, Stripe or user-supplied text is ever shown. `mapCheckoutError` classifies the failure from Stripe error codes first, then Medusa's error type, code, status and message. Console logging records a fixed label and the HTTP status only. Source-guard tests (Vitest) fail if UI or data code renders `error.message`.

| Code | Text shown |
| --- | --- |
| `card_declined` | Your card was declined. Please try another card. |
| `authentication_failed` | We couldn't verify your payment. Please try again or use another card. |
| `card_expired` | Your card has expired. Please use another card. |
| `incorrect_details` | Some card details are incorrect. Please check them and try again. |
| `insufficient_stock` | Some items in your cart are no longer available in the quantity you chose. Please update your cart. |
| `shipping_unavailable` | That shipping option isn't available for your address. Please choose another. |
| `discount_invalid` | That discount code isn't valid. |
| `discount_expired` | That discount code has expired. |
| `cart_expired` | Your cart has expired. Please start a new one. |
| `cart_completed` | This order has already been placed. |
| `payment_unavailable` | Card payments are not available right now. Please try again later. |
| `payment_processing` | Your payment is processing. Please wait a moment before trying again. |
| `order_failed` | We couldn't complete your order. If you were charged, please contact us before trying again. |
| `network` | We couldn't reach the store. Check your connection and try again. |
| `unknown` | Something went wrong. Please try again. |

## Cart behaviour

- **Cookie cart.** The cart id lives in a cookie. The cart persists across reloads.
- **Completed carts count as no cart.** `retrieveCart` also asks for `completed_at` and returns null for a completed cart; the next add creates a new cart and overwrites the cookie. The field is added by `withCompletedAt` in `src/lib/util/cart-fields.ts` (see Verification results for why that helper exists).
- **Second tab or retry.** When the cookie is gone but a cart id is supplied (a second tab, a retry after the order cleared the cookie), `placeOrderAction` looks that cart up. Only if it is already completed does it send the shopper to that order's confirmation. A cart that is not completed is never completed this way (`cart_expired`).
- **Double submit.** When completion reports an already-completed cart, it is asked once more: Medusa answers a completed cart with its existing order, so a double click or a webhook that got there first still lands on the confirmation. Add-to-cart buttons on the product page, buy-now and quick-add use an in-flight guard.
- **Stock.** Medusa's store cart API does not return `inventory_quantity` for variants (only the products route does), so the quantity select offers 1 to 10 and the real limit is the server's rejection, which shows the `insufficient_stock` text. A rejected increment keeps the line.
- **Discounts.** `applyPromotionAction` treats any failure other than a lost connection as an invalid code, and treats a code Medusa accepted but did not apply as invalid.

## Known limits

- **$0 carts and carts under $0.50 cannot be paid through Stripe** (Stripe's minimum charge). No special handling was built; the payment step has a dead gift-card branch only.
- **Expired and invalid discount codes show the same text** ("That discount code isn't valid."), because Medusa silently ignores an expired code and the store cart response cannot tell them apart. The `discount_expired` text exists but is reachable only when a message says so.
- **Stale cached cart after a webhook completion.** `retrieveCart` reads through a cached, tagged fetch. If the Stripe webhook completes a cart on the server, the shopper's cached copy (without `completed_at`) can be served until a storefront mutation revalidates the carts tag, and a failed add-to-cart does not revalidate it. Follow-up: revalidate the carts tag or clear the cookie when a mutation maps to `cart_completed`, or read uncached inside `getOrSetCart`. Not done.
- **After `processing` the payment button stays locked until reload;** there is no polling.
- **`orderOfCompletedCart`** redirects to the confirmation of any completed cart id the caller supplies. Ids are unguessable; confirm that the confirmation page checks ownership.
- **Guard channel matching by name** is a convenience; pin by id (see above).
- **The `console.error` stripping regex in the source-guard tests** is heuristic.

## Verification results

Verified against a local backend run from the worktree (`:9000`) and a sibling-built storefront (`:8000`), in real Chrome at 1280 and 390 px. **No Stripe keys were available, so no payment step was run.** All figures below are from the Phase 8 ledger.

Live, in the browser and over HTTP:

- **`pp_system_default` guard over HTTP.** Storefront publishable key: 400 "Manual payment is not available for this sales channel." POS publishable key (`apps/pos`): 200, session created.
- **Cart.** The first add from the product page updates the nav count and the drawer within about 1.5 to 3 s without a reload (Cart (1)); a second add of the same variant merges into one line (Cart (2)). The cart page shows 1 line, $89.00 for quantity 2 ($44.50 each). The cart persists across reload. Quantity 3 gives a subtotal of $133.50. Removing the last line shows the empty-cart message in the page.
- **Discounts.** Using two test promotions created for the check (and deleted afterwards): an invalid code and an expired code both show "That discount code isn't valid."; a valid 10% code applies, shows in the applied list and the discount row; removing it works.
- **Checkout up to payment.** Address (the country select starts empty on desktop when the cart has no shipping address), then delivery options (3 listed: US Standard $10, US Express $20, EasyPost USPS Priority). With US Standard selected the summary shows subtotal $44.50, shipping $10.00, taxes $0.00, total $54.50. The payment step then shows exactly "Card payments are not available right now. Please try again later.", with no payment radio, no place-order button and no manual option. No page errors.
- **Automated.** Storefront Vitest 799 tests in 112 files passing; `tsc --noEmit` 0 errors; backend config tests 31 passing (22 of them the guard); deploy tests 72 passing; `next build` 0 lint errors (two builds failed once each on a transient `next/font` Google Fonts fetch and passed on retry).

Two defects the real-browser pass found that unit tests had missed:

- **Every price showed 0.** A fix-wave change made `retrieveCart` append a plain `,completed_at` to the default field list. In Medusa a list whose entries all start with `+`, `*` or `-` is additive, and one plain entry turns the whole list into an explicit selection, so `total`, `subtotal`, `currency_code` and `items.total` came back null. The unit tests faked the cart response, so they could not see it. Fixed in `8630961e17` with `withCompletedAt` (`+completed_at` for additive lists, plain for explicit ones). What guards it now: a test that pins the exact fields string sent (ending `,+completed_at`), tests of both explicit caller lists, and a live check of 8 field-list shapes against the running API.
- **The cart table overflowed on mobile.** At 390 px the Total column was clipped and the table was 425 px wide. Fixed in `1e78cee6b7`. After the rebuild the document width equals the viewport width at 360, 390, 768 and 1280 px, with zero overflowing elements. This is a browser check; there is no unit test for layout.

## Not verified

- **Any Stripe payment.** Card success, decline, 3-D Secure, double click on the place-order button, order creation with a captured payment, the payment-return route and the webhook have never run against Stripe. They are covered by unit tests with fakes only. This needs the owner's test keys (see Setting up Stripe locally).
- **The Elements remount and async-method behaviour** from the code review: `<Elements key={clientSecret}>` is tested with a fake `Elements`, not the real Stripe element; behaviour with dashboard-enabled async methods is reasoned from the code, not observed.
- **A two-variant cart.** No multi-variant product was among the first 30 products.
- **The cart drawer on mobile.**
- **Expired versus invalid discount wording** beyond the one live check above (both showed the generic text, as expected).
- **Other browsers and devices.** Only Chrome at 1280 and 390 px (and the table check at 360 and 768).
- **CI.** The branch has not been run through CI.
- **The guard against the live POS channel's configuration.** The check used the POS publishable key and passed; whether the live DB's channel is still named "Point of Sale" in other environments is not known. Live DB channels seen locally: aifragrance.com, Amazon, Default Sales Channel, Mobile App, Point of Sale, Shopify.

Deferred minor findings from review (all in the ledger):

- Optimistic quantity-select flicker, and a short window while a promotion is being removed.
- The discount total lags the code list until the refreshed cart arrives.
- A lost cart in `applyPromotionAction` is reported as an invalid discount; a read failure in `startPaymentAction` looks like `cart_expired`; any 404 maps to `cart_expired`, including a missing line.
- `StripeSetupFailedContext` is a second context beside `StripeContext`.
- The stock cap in the quantity select is dead code in production (see Cart behaviour).
- Restyle leftovers: a few `bg-ui-*` / `text-ui-*` classes in `common/radio`, `order/payment-details` and `common/modal`, and a trailing `Divider` margin inside panels.
