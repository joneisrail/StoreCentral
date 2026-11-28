# Storefront Phase 8: Cart and Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real Stripe card checkout (test mode first) on the existing starter cart and checkout, with fixed friendly errors, no simulated payment, a restyled cart and checkout, and a browser-verified flow.

**Architecture:** The backend registers Medusa's Stripe payment provider only when `STRIPE_API_KEY` is set and a one-time script links `pp_stripe_stripe` to the US region next to `pp_system_default`. The storefront payment step lists only Stripe providers; server actions return result objects (never throw, because production masks thrown server-action errors) mapped by one error mapper to fixed text; the cart, drawer and checkout steps are checked and restyled with the Phase 2 tokens.

**Tech Stack:** Medusa v2 payment module + `@medusajs/payment-stripe`, Next 15.5 server actions, `@stripe/react-stripe-js`, Vitest, Jest (backend), real Chrome via playwright-core.

**Spec:** `docs/superpowers/specs/2026-11-28-storefront-phase-8-cart-checkout-design.md`

## Global Constraints

- Never simulate a payment: `pp_system_default` is never offered in the storefront; no code path creates an order without a succeeded or authorised Stripe payment.
- Secrets: `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` live only in backend env; the storefront reads only `NEXT_PUBLIC_STRIPE_KEY` (publishable). Nothing secret in `NEXT_PUBLIC_*`, logs, tests or docs.
- Server actions return `{ ok: true, ... } | { ok: false, error: string }` with fixed text from the mapper: raw `error.message`, Stripe error objects and Medusa messages never reach the page.
- Storefront tests: Vitest beside the code; `npx vitest run <paths>`; `npx tsc --noEmit` 0 errors; `ESLINT_USE_FLAT_CONFIG=false npx eslint <files>` exit 0; `next lint` errors fail `next build`. Backend tests: from `apps/backend`, `TEST_TYPE=unit NODE_OPTIONS=--experimental-vm-modules npx jest --runInBand --forceExit <paths>`; never place test files in folders Medusa loaders import (`src/scripts`, `src/api` route folders, `src/modules/<m>/` outside `__tests__`).
- Tailwind 3 tokens only (`ivory paper charcoal warm-grey line line-strong gold gold-deep`, `font-serif`), no alpha on CSS-var colours, touch targets at least 44 px.
- `next build` from a sibling copy outside the worktree (copy `apps/storefront` without `node_modules`/`.next`, rename the package, junction `node_modules`, `package.json` without BOM); remove junctions with `[IO.Directory]::Delete(path)` before any recursive delete.
- Mocks hid real defects in Phases 6 and 7: tests of payment, cart and error behaviour use the real components with a faked data layer where feasible, and the controller verifies in real Chrome.

## Review Focus

1. A thrown server-action error is masked in production ("An error occurred in the Server Components render"): every action the checkout calls returns a result. Task 2.
2. Double submit of "Place order" (two clicks, two tabs, retry after a timeout) creates at most one order; completing an already-completed cart sends the shopper to its confirmation. Tasks 2 and 3.
3. `pp_system_default` can never be selected in the storefront, even if the API lists it. Task 3.
4. Stale cart: after quantity change, removal, promotion or shipping change, drawer, page and checkout summary show the same totals. Task 4.
5. Insufficient stock at completion and a declined card leave the cart intact and show the right text. Tasks 2 to 4.

---

### Task 1: Stripe provider registration, env and region-link script

**Files:**
- Modify: `apps/backend/medusa-config.ts`, `apps/backend/.env.template`
- Create: `apps/backend/src/config/payment-providers.ts` (pure builder), `apps/backend/src/scripts/setup-stripe-payments.ts`
- Test: `apps/backend/src/__tests__/config/payment-providers.unit.spec.ts`

**Interfaces:**
- Produces: `buildPaymentModule(env: Record<string, string | undefined>): InputConfigModules[number] | null` returning `null` when `STRIPE_API_KEY` is absent or blank, otherwise a `@medusajs/medusa/payment` entry with providers `[{ resolve: "@medusajs/medusa/payment-stripe", id: "stripe", options: { apiKey, webhookSecret, capture: true } }]` plus the system default provider re-declared (read how `@medusajs/medusa` registers its default `payment-system` provider and how medusa-config re-declares fulfillment providers; verify the exact resolve path and id so `pp_system_default` survives).

- [ ] **Step 1:** Read the Payment module options and the default provider list in `node_modules/@medusajs/utils/dist/common/define-config.js` (the default payment entry) and the Stripe provider source under `packages/modules/providers/payment-stripe` (options, `identifier`, webhook path). Write the findings in the report.
- [ ] **Step 2: Write failing tests:** no key or blank key gives `null`; key gives an entry whose Stripe provider has `id: "stripe"`, `apiKey`, `webhookSecret` from env, `capture: true`, and the system default provider is still present; a missing `STRIPE_WEBHOOK_SECRET` with a key present still builds (with a logged warning is the provider's job) but the test asserts `webhookSecret` is undefined, not an empty string; the secret values never appear in any exported constant.
- [ ] **Step 3:** implement; `medusa-config.ts` spreads the module into `modules` only when non-null; `.env.template` documents `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` as backend-only with the Stripe CLI line for local webhooks.
- [ ] **Step 4:** `setup-stripe-payments.ts` (`medusa exec`): idempotently ensures the US region lists `pp_stripe_stripe` in addition to existing providers (use the Region module / `updateRegionsWorkflow`, never remove `pp_system_default`), prints what it changed, exits cleanly when Stripe is not registered ("Stripe is not configured; nothing to do"). Never print env values.
- [ ] **Step 5:** tests and `npx tsc --noEmit -p apps/backend` (no new errors); **Step 6: Commit** `feat(backend): stripe payment provider registered from env`.

### Task 2: Checkout error mapper and result-returning actions

**Files:**
- Create: `apps/storefront/src/lib/util/checkout-errors.ts`, `apps/storefront/src/lib/data/checkout-actions.ts` (result-returning wrappers)
- Modify: `apps/storefront/src/lib/data/cart.ts` (`applyPromotions`, `removeDiscount` implemented, `placeOrder`, `setShippingMethod`, `initiatePaymentSession`, `updateLineItem`, `deleteLineItem`, `addToCart` keep their behaviour but the checkout UI calls the wrappers)
- Test: beside each new file

**Interfaces:**
- Produces: `type CheckoutErrorCode = "card_declined" | "authentication_failed" | "card_expired" | "incorrect_details" | "insufficient_stock" | "shipping_unavailable" | "discount_invalid" | "discount_expired" | "cart_expired" | "cart_completed" | "payment_unavailable" | "network" | "unknown"`; `mapCheckoutError(input: unknown): { code: CheckoutErrorCode; message: string }` (fixed friendly text per code, English, sentence case, no raw input echoed); `type ActionResult<T = void> = { ok: true; data?: T } | { ok: false; code: CheckoutErrorCode; error: string }`; wrappers `placeOrderAction(cartId?)`, `applyPromotionAction(code)`, `removePromotionAction(code)`, `setShippingMethodAction(...)`, `startPaymentAction(providerId)`, `updateLineAction`, `removeLineAction` each returning `ActionResult` and never throwing; `placeOrderAction` redirects to the confirmation (Next `redirect` rethrown correctly, not swallowed) when the cart is already completed or completes.

- [ ] **Step 1: Write failing tests** for `mapCheckoutError`: Stripe `error.code` values `card_declined`, `expired_card`, `incorrect_cvc`, `incorrect_number`, `authentication_required` map to their codes; Medusa messages containing "inventory"/"out of stock" map to `insufficient_stock`; "promotion"/"code" not found maps to `discount_invalid`, expired to `discount_expired`; HTTP 404/409 on a cart maps to `cart_expired`/`cart_completed`; a network `TypeError("fetch failed")` maps to `network`; an object with a hostile `message` (`<script>`, a secret-looking string) maps to `unknown` and the output text never contains the input. Wrapper tests with a faked SDK: success returns `{ok:true}`, a throwing SDK returns `{ok:false, code, error}` and the thrown message is absent from the result; `placeOrderAction` on a completed cart (409 or `type: "order"`) redirects once.
- [ ] **Step 2:** fail. **Step 3:** implement; implement `removeDiscount` via `sdk.store.cart.update(cartId, { promo_codes: remaining })` (fetch current codes, filter, update); leave the dead gift-card stubs out of the wrappers. **Step 4:** tests, `tsc`, eslint green. **Step 5: Commit** `feat(storefront): checkout error mapper and result-returning actions`.

### Task 3: Payment step, place-order and the no-simulation guard

**Files:**
- Modify: `apps/storefront/src/modules/checkout/components/payment/index.tsx`, `payment-button/index.tsx`, `payment-container/index.tsx`, `payment-wrapper/*`, `review/index.tsx`, `error-message/index.tsx`, `lib/constants.tsx` (helpers only)
- Test: beside each

**Interfaces:**
- Consumes: Task 2 wrappers and `mapCheckoutError`.
- Produces: `listSelectableProviders(providers): Provider[]` keeping only `isStripeLike` providers (never `pp_system_default`, `isManual`); the payment step renders `Card payments are not available right now. Please try again later.` when the list is empty; `PaymentButton` renders only the Stripe branch (the manual-payment branch is deleted), disables itself while a payment or order is pending and guards double submit with a ref; Stripe confirmation errors go through `mapCheckoutError`.

- [ ] **Step 1: Write failing tests:** provider filter excludes `pp_system_default` and `pp_paypal_paypal`; the step with only `pp_system_default` shows the unavailable text and no place-order button; the button is disabled after the first click and a second click does not call `placeOrderAction` again; a Stripe `card_declined` shows the mapped declined text and never `error.message`; the review step shows the mapped error when `placeOrderAction` returns `{ ok:false, code:"insufficient_stock" }`; no component renders a raw error string (grep test: no `err.message`/`error.message` in the checkout components except through the mapper).
- [ ] **Step 2:** fail. **Step 3:** implement; delete the manual payment button and its container entry; keep the Stripe wrapper unchanged except for error handling. **Step 4:** full storefront Vitest, `tsc`, eslint. **Step 5: Commit** `feat(storefront): stripe-only payment step with friendly errors and a double-submit guard`.

### Task 4: Cart behaviour, discount UI and totals consistency

**Files:**
- Modify: `apps/storefront/src/modules/cart/templates/{index,items,summary,preview}.tsx`, `modules/cart/components/item/*`, `modules/layout/components/cart-dropdown/index.tsx`, `modules/checkout/components/discount-code/index.tsx`, `modules/checkout/components/shipping/index.tsx`, `lib/data/cart.ts` as needed
- Test: beside each

**Interfaces:**
- Consumes: Task 2 wrappers.
- Produces: quantity controls that respect stock (max from the variant's `inventory_quantity` unless backorder allowed) and show the mapped `insufficient_stock` text on failure; discount box that applies, shows applied codes with a remove control and the mapped invalid/expired text; shipping step errors mapped (`shipping_unavailable`); empty-cart state after the last line is removed; drawer and page read the same cart data and revalidate the same tags after every mutation.

- [ ] **Step 1: Write failing tests:** quantity increment beyond stock is blocked or shows the mapped text and leaves the line unchanged; removing the last line shows the empty state in drawer and page; an invalid code shows `Discount code is not valid.`-style mapped text (use the mapper's text), a valid code shows the code with a remove control and the discount row in the summary; two different variants of one product are two lines; after `updateLineAction`/`removeLineAction`/`applyPromotionAction` the revalidation helper is called for the carts tag (assert via the faked data layer).
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** tests, `tsc`, eslint. **Step 5: Commit** `feat(storefront): cart quantity, discount and shipping behaviour with mapped errors`.

### Task 5: Restyle cart, drawer and checkout with the design tokens

**Files:**
- Modify: the cart templates, `cart-dropdown`, checkout form and summary components, address, shipping, payment and review components (classes only; no behaviour changes)
- Test: update existing class-based tests; add a token-guard test

- [ ] **Step 1: Write a failing token-guard test** scanning the cart, cart-dropdown and checkout component sources: no `ui-bg-*`/`ui-fg-*` default Medusa colour utilities remain on surfaces the brief covers (allow `ui-*` on third-party widgets only if listed in the test), no `warm-gray`, no raw hex colours; interactive elements carry the `min-h-[44px]` (or equivalent) class.
- [ ] **Step 2:** fail. **Step 3:** restyle: ivory page, paper cards with `border-line`, `font-serif` headings, charcoal primary buttons with `hover:bg-gold-deep`, gold-deep focus rings, consistent spacing; keep every `data-testid`. **Step 4:** full Vitest, `tsc`, eslint; real-Chrome screenshots are taken by the controller in Task 6. **Step 5: Commit** `feat(storefront): restyle cart and checkout with the design tokens`.

### Task 6: Real-browser verification and docs (controller)

**Files:**
- Create: `docs/storefront/CHECKOUT.md`
- Modify: `docs/storefront/IMPLEMENTATION_PLAN.md` (Phase 8 row), `docs/storefront/TECH_STACK.md` if the payment row needs it

- [ ] **Step 1 (controller):** with the owner's Stripe test keys in `apps/backend/.env` (`STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`) and `apps/storefront/.env` (`NEXT_PUBLIC_STRIPE_KEY`), run `npx medusa exec ./src/scripts/setup-stripe-payments.ts`, restart the backend, create a test promotion in the admin, rebuild the storefront from a sibling copy. If keys are absent, verify everything up to the payment step and mark the payment steps "not verified".
- [ ] **Step 2 (controller, real Chrome, production build):** add, quantity, remove, reload persistence, two variants, drawer vs page totals, valid and invalid discount, shipping change changes the total, `4242 4242 4242 4242` succeeds and the order exists in Medusa with a captured payment, `4000 0000 0000 0002` shows the declined text and keeps the cart, `4000 0025 0000 3155` completes after 3D Secure, double click creates one order, the confirmation page renders; screenshots of the cart, drawer and each checkout step at 1280 and 390 px; check the page never shows a raw error and `pp_system_default` is never listed.
- [ ] **Step 3:** write `CHECKOUT.md` (architecture, env variables, running Stripe locally with test cards and the Stripe CLI, the error table from the mapper, verification results from the ledger only, "Not verified"); update the plan and tech-stack docs. **Step 4: Commit** `docs(storefront): checkout guide and verification results`.
