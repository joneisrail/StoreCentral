# Storefront Phase 9: Customer Experience

Brief: `apps/storefront/CLAUDE.md`, Phase 9. Acceptance: authentication works; customer-specific data is protected; guest shopping works; wishlist persistence works.

## What was found (read from the code, 2026-12-01)

- The starter already ships login/register (`modules/account/components/{login,register}`), logout (`signout` in `lib/data/customer.ts`), profile name/email/phone/password/billing, an address book, order list and order detail, all calling Medusa's customer and auth APIs. Login merges the guest cart (`transferCart`). They use starter styling, not the Phase 2 tokens.
- Recently viewed products already exist (`lib/util/recently-viewed.ts`, `lib/data/recent-products.ts`, `modules/products/components/recently-viewed`), built in Phase 5.
- Missing: password recovery (no storefront pages; the backend has no Notification provider, so nothing can send email), wishlist (no module, routes or UI), order tracking (no tracking number or link shown anywhere).
- Backend conventions to copy: custom module with migrations and a link to the customer module (`src/modules/review`, `src/links/review-customer.ts`), routes under `src/api/store/*` with `middlewares.ts`, Zod from `@medusajs/framework/zod`, mutations through workflows.

## Decisions (owner: "take all recommended")

- **Email:** Resend through a custom Medusa Notification provider (`apps/backend/src/modules/resend-notification`). Registered only when `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are set (same conditional pattern as Stripe in `src/config/payment-providers.ts`). Without them the backend boots, the forgot-password page says "Password recovery is not available right now. Please try again later.", and nothing is faked or logged as a substitute.
- **Wishlist:** server-side for signed-in customers (new `wishlist` module), browser storage for guests, merged into the account on login.
- **Password reset:** Medusa's own flow (`sdk.auth.resetPassword` emits `auth.password_reset`; a subscriber sends the link; `sdk.auth.updateProvider` with the token sets the new password). The response never reveals whether an account exists.
- **Order tracking:** signed-in only, shown on order detail from the order's fulfillment labels (tracking number and URL). Guest order lookup is out of scope.
- **Recently viewed:** verified, not rebuilt; shown on the account overview.

## Design

1. **Backend, wishlist module.** Model `wishlist_item` (`id`, `customer_id`, `product_id`; unique on customer+product where not deleted). Service is CRUD only. Workflows `add-to-wishlist` and `remove-from-wishlist` (idempotent; add validates the product exists). Routes, all behind `authenticate("customer", ["session", "bearer"])`, always scoped to `req.auth_context.actor_id` (never a client-supplied customer id): `GET /store/customers/me/wishlist` (returns product ids, capped at 200), `POST /store/customers/me/wishlist` `{product_id}`, `DELETE /store/customers/me/wishlist/:product_id`, `POST /store/customers/me/wishlist/merge` `{product_ids: string[]}` (max 100, ignores unknown or duplicate ids). Migration generated and run.
2. **Backend, email.** `resend-notification` provider (`channels: ["email"]`) sending through Resend's HTTP API. Config builder `buildNotificationModule(env)` returns null without keys. Subscriber `src/subscribers/password-reset.ts` on `auth.password_reset` for actor type `customer`: builds `${STOREFRONT_URL}/account/reset-password?token=...&email=...` (token never logged) and sends a plain, branded email. `STOREFRONT_URL` is a new env value with a documented default for local development. `.env.template` and `deploy/.env.example` list the new variables.
3. **Storefront, auth.** New pages `/account/forgot-password` and `/account/reset-password`, server actions returning `{ok, text}` results with fixed copy (no raw Medusa messages). Login and register errors map to fixed text through the Phase 8 `checkout-errors` pattern (new `account-errors.ts`). Login keeps the guest-cart transfer and also runs the wishlist merge. Logout clears the cookie and the cached customer.
4. **Storefront, protection.** Every `/account/*` page and action requires the auth cookie; without it the login view shows (no data fetched). Customer data is fetched only with the caller's own token; wishlist and order calls take no customer id from the client. Tests prove an unauthenticated call is rejected at each wishlist route and that a second customer cannot read or delete the first one's items.
5. **Storefront, wishlist UI.** A heart button (44 px target, `aria-pressed`, accessible name) on product cards and the product page; `/account/wishlist` page lists saved products with add-to-cart links and remove; nav shows no count. Optimistic update with rollback and a fixed error text on failure. Guests: ids in `localStorage` (try/catch around every access; works with storage blocked by simply not saving), merged on login then cleared; the merge is idempotent.
6. **Storefront, account pages.** Overview, profile, addresses, orders and order detail restyled with the Phase 2 tokens and `font-serif` headings, touch targets at least 44 px, no horizontal scroll at 360/390/768/1280 px. Order detail shows tracking number and link per fulfillment, or "Tracking will appear here once your order ships." Address form errors are fixed text. A `token-guard` test (as in Phase 8) fails on starter colours in the account modules.
7. **Docs.** `docs/storefront/ACCOUNTS.md`: architecture, env variables, Resend setup, wishlist API, protection model, error table, verification results and "Not verified".

## Error handling

- No Resend keys: forgot-password shows the unavailable text; the reset page for an invalid or expired token shows "This reset link is invalid or has expired. Request a new one." Unknown email and known email give the same response and timing-independent text.
- Backend unreachable: account pages show a fixed retry message, not a crash; wishlist button rolls back.
- Duplicate wishlist add, or removing an absent item: success, no error.
- Rate limiting: not in scope here (no platform limiter exists); reset requests are only an email send per request, noted in "Not verified".

## Testing and acceptance

- Backend (Jest): wishlist service and workflows, route auth (401 unauthenticated, owner scoping, merge limits), notification config builder with and without keys, subscriber builds the link and sends only for customers.
- Storefront (Vitest): account-errors mapper, wishlist guest storage and merge, heart button states, forgot/reset actions, token guard.
- Real Chrome against the live backend and a production build (sibling-copy build as in Phase 8): register, logout, login, wrong password text, profile edit, address add/edit/delete, order list and detail, wishlist add on card and page, reload persistence, second browser context sees the same list after login, guest adds then logs in and the items merge, guest checkout still works (Phase 8 flow up to the payment step), unauthenticated `/account/wishlist` shows login, direct API call without a token is 401, layouts at 360/390/768/1280 px with zero overflow.
- Password reset end to end needs the owner's Resend key; without it the unavailable state and the token-invalid state are verified and the report says the email delivery is not verified.

## Out of scope

Social login, email verification enforcement, guest order lookup, saved cards, order emails and shipping notifications, wishlist sharing, multiple wishlists, a wishlist count in the nav, rate limiting, POS and seller-hub customer features.
