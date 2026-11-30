# Storefront Phase 9: Customer Experience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registration, login, logout, password recovery by email, profile, addresses, order history with tracking, a persistent wishlist and recently viewed, on the existing starter account pages restyled with the Phase 2 tokens, with customer data protected and guest shopping unchanged.

**Architecture:** A new backend `wishlist` module (model, service, workflows, authenticated store routes scoped to the caller) and a Resend notification provider registered only when its env keys exist, with a subscriber that mails the Medusa password-reset link. The storefront adds forgot/reset pages, a fixed-text account error mapper, a wishlist data layer (server for customers, browser storage for guests, merged on login), a heart button and a wishlist page, and restyles the account area.

**Tech Stack:** Medusa v2.21.2 (module, workflows, notification module, auth `emailpass`), Resend HTTP API, Next 15.5 server actions, Vitest, Jest (backend), real Chrome via playwright-core.

**Spec:** `docs/superpowers/specs/2026-12-01-storefront-phase-9-customer-experience-design.md`

## Global Constraints

- Customer scoping: wishlist and order data are always read and written for `req.auth_context.actor_id` (backend) or the caller's own auth cookie (storefront). No route or action accepts a customer id from the client.
- Mutations go through workflows; routes only validate and call them. Routes: GET, POST, DELETE only. Zod from `@medusajs/framework/zod`; names in camelCase for module registration (`wishlist`).
- Secrets: `RESEND_API_KEY` backend-only; never in `NEXT_PUBLIC_*`, logs, tests or docs. The reset token is never logged.
- No faked email: without `RESEND_API_KEY` and `RESEND_FROM_EMAIL` the backend boots, registers no notification provider, and the forgot-password page shows "Password recovery is not available right now. Please try again later."
- Server actions return `{ ok: true, ... } | { ok: false, error: string }` with fixed text; raw Medusa or fetch messages never reach the page (production masks thrown errors).
- Storefront tests: Vitest beside the code; `npx vitest run <paths>`; `npx tsc --noEmit` 0 errors; `ESLINT_USE_FLAT_CONFIG=false npx eslint <files>` exit 0 (`next lint` errors fail `next build`). Backend tests from `apps/backend`: `TEST_TYPE=unit NODE_OPTIONS=--experimental-vm-modules npx jest --runInBand --forceExit <paths>`; test files only in `__tests__` folders (never inside `src/api` route folders, `src/scripts`, or a module root).
- Tailwind 3 tokens only (`ivory paper charcoal warm-grey line line-strong gold gold-deep`, `font-serif`), no alpha on CSS-var colours, touch targets at least 44 px, no horizontal overflow at 360/390/768/1280 px.
- Every `localStorage` access in try/catch; the page works with storage blocked.
- `next build` from a sibling copy outside the worktree (copy `apps/storefront` without `node_modules`/`.next`, rename the package, junction `node_modules`, `package.json` without BOM); remove junctions with `[IO.Directory]::Delete(path)` before any recursive delete. A transient next/font Google Fonts error: retry once.
- Field lists: when a Medusa query uses plain entries the default totals are dropped; additive lists use `+field` (see `withCompletedAt` in `lib/util/cart-fields.ts`). Mocks hid real defects in Phases 6 to 8: the controller verifies in real Chrome against the live API.

## Review Focus

1. Cross-customer access: customer B cannot list, add to or delete customer A's wishlist, and an unauthenticated request is 401 on every wishlist route. Tasks 1 and 2.
2. Guest wishlist merge on login is idempotent (login twice, duplicates, unknown or deleted product ids, more than 100 ids) and never loses the guest's items on failure. Tasks 2 and 5.
3. Password reset never reveals whether an email has an account, and an expired or reused token shows the fixed invalid-link text. Tasks 3 and 4.
4. Blocked or full `localStorage` and a backend outage degrade to fixed text, not a crash or a stuck heart. Task 5.
5. A signed-out visit to any `/account/*` URL shows the login view and fetches no customer data. Task 6.

---

### Task 1: Wishlist module

**Files:**
- Create: `apps/backend/src/modules/wishlist/{index.ts,service.ts,models/wishlist-item.ts}`, migration via `npx medusa db:generate wishlist`
- Modify: `apps/backend/medusa-config.ts` (register `./src/modules/wishlist`)
- Test: `apps/backend/src/modules/wishlist/__tests__/wishlist-module-service.spec.ts` (same style as `src/modules/review/__tests__`)

**Interfaces:**
- Produces: `WISHLIST_MODULE = "wishlist"`; model `wishlist_item` with `id`, `customer_id: text`, `product_id: text`, unique index on `(customer_id, product_id)` where `deleted_at IS NULL`; service `WishlistModuleService` (MedusaService CRUD) plus `listProductIds(customerId: string, limit = 200): Promise<string[]>`, `addItems(customerId: string, productIds: string[]): Promise<number>` (idempotent, returns count newly added), `removeItem(customerId: string, productId: string): Promise<void>` (absent item is not an error).

- [ ] **Step 1: Write failing tests:** add twice stores one row; `addItems` with duplicates in the input stores each once and returns the new count; `listProductIds` returns only that customer's ids, newest first, capped at `limit`; `removeItem` for another customer's item or an absent one leaves everything intact and does not throw; soft-deleted item can be re-added.
- [ ] **Step 2:** run, fail. **Step 3:** implement model, service, `index.ts` (`Module(WISHLIST_MODULE, { service })`), register in config, generate the migration, run `npx medusa db:migrate` against the dev database (the controller confirms before running against the shared DB; the implementer only generates and tests). **Step 4:** tests green, `npx tsc --noEmit -p apps/backend` no new errors. **Step 5: Commit** `feat(backend): wishlist module`.

### Task 2: Wishlist workflows and store routes

**Files:**
- Create: `apps/backend/src/workflows/{add-to-wishlist.ts,remove-from-wishlist.ts}`, `apps/backend/src/api/store/customers/me/wishlist/{route.ts,middlewares.ts,[product_id]/route.ts,merge/route.ts}`
- Modify: `apps/backend/src/api/middlewares.ts` (spread the wishlist middlewares and add `authenticate('customer', ['session','bearer'])` for `/store/customers/me/wishlist*`)
- Test: `apps/backend/src/workflows/__tests__/wishlist-workflows.spec.ts`, `apps/backend/src/api/__tests__/wishlist-routes.spec.ts` (match how existing route tests in `src/api/__tests__` call handlers; if none exist, test the handlers with fake `req`/`res` and the middleware matcher list)

**Interfaces:**
- Consumes: Task 1 service via `WISHLIST_MODULE`.
- Produces: `addToWishlistWorkflow` input `{ customer_id: string; product_ids: string[] }` (validates every id exists via the product module, silently drops unknown ids, caps the input at 100, returns `{ added: number }`); `removeFromWishlistWorkflow` input `{ customer_id; product_id }`. Routes: `GET /store/customers/me/wishlist` returns `{ product_ids: string[] }`; `POST` body `{ product_id: string }` returns `{ product_ids }`; `DELETE /store/customers/me/wishlist/:product_id` returns `{ product_ids }`; `POST /store/customers/me/wishlist/merge` body `{ product_ids: string[] }` (max 100, strings only) returns `{ product_ids }`. `customer_id` always comes from `req.auth_context.actor_id`.

- [ ] **Step 1: Write failing tests:** each route handler passes `actor_id` (never a body or query customer id) to the workflow, a body that includes `customer_id` is ignored; the middleware list protects all four routes with `authenticate`; merge with 101 ids is rejected by the schema (400), with a non-string id is rejected, with an unknown id drops it and still succeeds, with duplicates adds once; add of an unknown product id adds nothing; delete of an absent id returns the unchanged list.
- [ ] **Step 2:** fail. **Step 3:** implement workflows (steps with rollback not needed for idempotent adds, but compensate removal by re-adding) and routes; `GET` reads through the module service. **Step 4:** tests green, `tsc`, then a live smoke by the controller (401 without token; list/add/delete/merge with a real customer token; second customer sees nothing). **Step 5: Commit** `feat(backend): wishlist workflows and customer-scoped store routes`.

### Task 3: Resend notification provider and password-reset email

**Files:**
- Create: `apps/backend/src/modules/resend-notification/{index.ts,service.ts}`, `apps/backend/src/config/notification-providers.ts`, `apps/backend/src/subscribers/password-reset.ts`
- Modify: `apps/backend/medusa-config.ts` (spread `buildNotificationModule(process.env)` when non-null), `apps/backend/.env.template`, `deploy/.env.example`
- Test: `apps/backend/src/__tests__/config/notification-providers.unit.spec.ts`, `apps/backend/src/subscribers/__tests__/password-reset.spec.ts`, `apps/backend/src/modules/resend-notification/__tests__/service.spec.ts`

**Interfaces:**
- Produces: `buildNotificationModule(env): InputConfigModules[number] | null` (null unless both `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are non-blank; entry `@medusajs/medusa/notification` with one provider, `id: "resend"`, `channels: ["email"]`, options `{ apiKey, from }`); `ResendNotificationService` extends `AbstractNotificationProviderService` with `static identifier = "resend"` and `send(notification)` posting `https://api.resend.com/emails` with fetch (`from`, `to`, `subject`, `html`, `text`), throwing a `MedusaError` with a fixed message on a non-2xx response and never including the key or response body in it; subscriber `passwordResetHandler` on event `auth.password_reset` (data `{ entity_id, actor_type, token }`) that, only for `actor_type === "customer"`, builds `${STOREFRONT_URL}/us/account/reset-password?token=<token>&email=<entity_id>` (`STOREFRONT_URL` defaults to `http://localhost:8000` in the template only, required-and-non-empty check at send time), sends a short branded plain email with the link and an "ignore this email if you did not ask" line, and logs only a fixed line with no token or address.

- [ ] **Step 1: Write failing tests:** builder returns null for missing/blank key or from, entry with both; service posts the exact JSON to the Resend URL with a bearer header (fake `fetch`), 4xx/5xx throws the fixed message that contains neither the key nor the body; subscriber ignores `actor_type: "user"`, sends once for a customer with a link containing the URL-encoded token and email, never logs the token (spy on the logger), and does nothing (no throw) when the notification module is not registered.
- [ ] **Step 2:** fail. **Step 3:** implement; env templates document `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `STOREFRONT_URL`. **Step 4:** tests, `tsc`. **Step 5: Commit** `feat(backend): resend notification provider and password reset email`.

### Task 4: Account error mapper, login/register hardening, forgot and reset password

**Files:**
- Create: `apps/storefront/src/lib/util/account-errors.ts`, `apps/storefront/src/lib/data/account-actions.ts`, `apps/storefront/src/app/[countryCode]/(main)/account/forgot-password/page.tsx`, `apps/storefront/src/app/[countryCode]/(main)/account/reset-password/page.tsx`, `apps/storefront/src/modules/account/components/{forgot-password,reset-password}/index.tsx`
- Modify: `apps/storefront/src/lib/data/customer.ts` (`login`/`signup` return mapped fixed text, not `String(error)`), `modules/account/components/login/index.tsx` (link "Forgot your password?")
- Test: beside each new file, plus `customer.test.ts`

**Interfaces:**
- Produces: `type AccountErrorCode = "invalid_credentials" | "email_taken" | "weak_password" | "reset_invalid" | "reset_unavailable" | "network" | "unknown"`; `mapAccountError(input: unknown): { code; message }` fixed English text (invalid credentials: "That email and password don't match."; email taken: "An account with this email already exists."; reset invalid: "This reset link is invalid or has expired. Request a new one."; reset unavailable: "Password recovery is not available right now. Please try again later."; weak password: "Choose a password of at least 8 characters."); `requestPasswordResetAction(email: string): Promise<ActionResult>` always answers `{ok:true}` with the text "If an account exists for that email, a reset link is on its way." for any well-formed email regardless of the backend result, except `reset_unavailable` when the backend reports the notification provider is missing or the call fails with a network error; `resetPasswordAction(token: string, email: string, password: string): Promise<ActionResult>` via `sdk.auth.updateProvider("customer","emailpass",{ email, password }, token)`. Server actions never throw.

- [ ] **Step 1: Write failing tests:** mapper cases (401 "Invalid email or password" to invalid_credentials, "already exists" to email_taken, a hostile message is never echoed); `requestPasswordResetAction` returns the identical result for a known and an unknown email (fake SDK resolving and rejecting 404); network failure returns `reset_unavailable`; `resetPasswordAction` with an expired token returns `reset_invalid`; password under 8 characters is rejected before any request; forgot/reset components render the fixed texts, disable the button while pending, and the reset page without `token` and `email` shows the invalid text.
- [ ] **Step 2:** fail. **Step 3:** implement with the Phase 2 look. **Step 4:** tests, `tsc`, eslint. **Step 5: Commit** `feat(storefront): password recovery and fixed account error text`.

### Task 5: Wishlist data layer, heart button, wishlist page, merge on login

**Files:**
- Create: `apps/storefront/src/lib/util/guest-wishlist.ts`, `apps/storefront/src/lib/data/wishlist.ts`, `apps/storefront/src/modules/wishlist/components/{wishlist-button,wishlist-grid}/index.tsx`, `apps/storefront/src/app/[countryCode]/(main)/account/@dashboard/wishlist/page.tsx`
- Modify: `modules/products/components/product-preview/index.tsx`, `modules/store/components/store-hits/catalog-card.tsx`, the product page actions area (`modules/products/templates/product-info` or the existing actions component), `modules/account/components/account-nav` (Wishlist link), `lib/data/customer.ts` (`completeLogin` calls the merge after `transferCart`; a merge failure never fails the login and keeps the guest items)
- Test: beside each new file

**Interfaces:**
- Produces: `guest-wishlist.ts`: `readGuestWishlist(): string[]`, `addGuest(id)`, `removeGuest(id)`, `clearGuestWishlist()` (all try/catch, cap 100, de-duplicated, ignore non-strings from corrupt storage); `wishlist.ts` (`"use server"`): `listWishlistAction(): Promise<ActionResult<{ product_ids: string[] }>>`, `toggleWishlistAction(productId: string, on: boolean)`, `mergeGuestWishlistAction(ids: string[])` calling the Task 2 routes with the caller's auth headers, returning fixed-text results; `WishlistButton({ productId, signedIn }: ...)` (44 px target, `aria-pressed`, accessible name "Add to wishlist"/"Remove from wishlist", optimistic with rollback and the fixed text "We couldn't update your wishlist. Please try again.", guests use storage); `WishlistGrid` renders saved products via the existing product data function with the same cards.

- [ ] **Step 1: Write failing tests:** guest storage with `localStorage` throwing on read and on write (button still toggles in memory, no crash), corrupt JSON, 101 ids; button optimistic add then rollback on a failing action and shows the text; signed-in button calls the action, guest button never calls the server; merge runs once after login and clears guest storage only when the server returned success; login still succeeds when the merge fails; the grid renders an empty state "Your wishlist is empty." and skips product ids that no longer exist.
- [ ] **Step 2:** fail. **Step 3:** implement; the wishlist page requires the customer (Task 6 pattern) and fetches ids then products. **Step 4:** tests, `tsc`, eslint. **Step 5: Commit** `feat(storefront): wishlist with guest storage and merge on login`.

### Task 6: Account pages restyle, protection and order tracking

**Files:**
- Modify: everything under `apps/storefront/src/modules/account/**` and `apps/storefront/src/modules/order/**` that carries starter styling; `app/[countryCode]/(main)/account/layout.tsx` and `@dashboard` pages; `lib/data/orders.ts` (fulfillment labels in the field list, additive `+` form); `modules/order/components/shipping-details` (tracking)
- Create: `apps/storefront/src/modules/account/token-guard.test.ts` (pattern of `modules/cart/token-guard.test.ts`)
- Test: beside changed components

**Interfaces:**
- Consumes: `mapAccountError` (Task 4), `ActionResult`.
- Produces: order detail shows, per fulfillment, the tracking number and a link built only from an `http(s)` label URL (anything else renders the number without a link), or "Tracking will appear here once your order ships."; address add/edit/delete actions return `ActionResult` with fixed text; every `@dashboard` page and server action in the account area returns the login view or `{ok:false}` without any backend customer call when the auth cookie is missing.

- [ ] **Step 1: Write failing tests:** token guard fails on starter colour classes in the account and order modules; a signed-out render of each dashboard page does not call `retrieveCustomer`'s backend fetch with credentials and shows the login view (fake cookies); tracking: `javascript:` and `data:` label URLs render as plain text, an `https` URL renders a link with `rel="noopener noreferrer"` and `target="_blank"`; an order with no fulfillment shows the waiting text; address form error text is fixed.
- [ ] **Step 2:** fail. **Step 3:** restyle with tokens and `font-serif` headings, 44 px targets, check 360/390/768/1280 for overflow with a small DOM test where feasible (the controller measures in Chrome). **Step 4:** full storefront suite, `tsc`, eslint. **Step 5: Commit** `feat(storefront): account area restyle, protection and order tracking`.

### Task 7: Real-browser verification and docs (controller)

- [ ] Build a production storefront from the sibling copy; run the worktree backend; register, logout, login, wrong-password text, profile and address edit, order list and detail (create an order only if Stripe is configured, otherwise use an existing order), wishlist add on a card and on the product page, reload persistence, second browser context logs in and sees the same list, guest wishlist then login merges, guest checkout through to the payment step, signed-out `/account/wishlist` shows login, direct API calls without a token are 401, customer B cannot see customer A's items, forgot-password shows the unavailable state without Resend keys and the invalid-token state on a bad link, layouts at 360/390/768/1280 px with zero overflowing elements. With a Resend key (if supplied): the reset email arrives and the new password works.
- [ ] Write `docs/storefront/ACCOUNTS.md` (architecture, env variables, Resend setup, wishlist API, protection model, error table, verification results, "Not verified") and one row each in `docs/storefront/IMPLEMENTATION_PLAN.md` and `TECH_STACK.md`.
