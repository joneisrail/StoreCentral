# Storefront Accounts, Wishlist and Order Tracking

How customer accounts, the wishlist, password recovery and order tracking in the storefront (`apps/storefront`) and backend (`apps/backend`) work after Phase 9, how to set up email locally and what has and has not been verified. This describes only what is implemented.

## Overview

Phase 9 adds a server-side wishlist (with a guest wishlist that merges on sign-in), email password recovery through Resend, owner-scoped order tracking, and a hardened account area where every signed-out route shows the sign-in view. Recently viewed products already existed from Phase 5 and were not changed.

## Architecture

### Wishlist (backend)

- **Module.** `apps/backend/src/modules/wishlist` (model, migration, `service.ts`). `listProductIds(customerId, limit = 200)` returns the customer's product ids, newest first.
- **Workflows.** `src/workflows/add-to-wishlist.ts` and `src/workflows/remove-from-wishlist.ts`. Adding is idempotent; ids that do not exist or are not published are dropped.
- **Routes** (`src/api/store/customers/me/wishlist/**`, validation in `middlewares.ts`, registered in `src/api/middlewares.ts`): `GET` and `POST` on the collection, `DELETE /:product_id`, and `POST /merge`. See the API reference below.

### Password recovery (backend)

- **Resend provider.** `src/modules/resend-notification` is a Notification Module provider for the `email` channel. `src/config/notification-providers.ts` (`buildNotificationModule`) registers it only when both `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are non-blank. Without them it returns null and the backend boots with Medusa's default notification module. When Resend is registered, the built-in local provider (admin `feed` channel) is re-registered beside it, because declaring `providers` replaces the default list.
- **Subscriber.** `src/subscribers/password-reset.ts` listens for Medusa's reset event and sends the email. It skips quietly when recovery is unavailable.
- **Availability.** `isPasswordRecoveryAvailable` is true only when the notification module is registered and `STOREFRONT_URL` is non-blank. One definition is shared by the subscriber and the status route.
- **Status route.** `GET /store/password-recovery/status` returns `{ "available": boolean }`. The storefront uses it to show the form or the "not available" text.

### Order tracking (backend)

`GET /store/customers/me/orders/:id/tracking` (`src/api/store/customers/me/orders/[id]/tracking/route.ts`). Ownership is part of the query filter (`id` and `customer_id`), so an unknown order and someone else's order give the same 404. The response is projected field by field; nothing else from the graph (label URLs, `data`, `metadata`, provider ids) reaches the browser.

### Storefront account layout

- **Parallel routes.** `src/app/[countryCode]/(main)/account/` has a layout that renders one slot: `@dashboard` for a signed-in customer, `@login` otherwise. The forgot-password and reset-password pages live under `@login`, because the layout renders only one slot.
- **`requireCustomerAuth`** (`src/lib/data/require-customer.ts`). Server data functions and actions call it first. `getAuthHeaders` returns `{}` when the customer is signed out, which Medusa treats as an anonymous request, so a missing check would not fail loudly; use `requireCustomerAuth`.
- **Wishlist state.** `WishlistProvider` (`src/modules/wishlist/components/wishlist-provider`) is mounted in the `(main)` layout. Signed out, it keeps product ids in `localStorage` under `sc.wishlist.v1` (`src/lib/util/guest-wishlist.ts`). When sign-in flips, the provider calls the merge route with the guest ids and empties guest storage on success. The merge runs in the client provider, not in the login action, because the server cannot read the guest's `localStorage`. Hearts update optimistically.

## Environment variables

| Variable | Where | Meaning |
| --- | --- | --- |
| `RESEND_API_KEY` | backend only | Resend API key. Needed, with `RESEND_FROM_EMAIL`, to register the email provider |
| `RESEND_FROM_EMAIL` | backend only | Verified sender, for example `Fragrance House <orders@example.com>` |
| `STOREFRONT_URL` | backend only | Storefront base URL used for the reset link, for example `http://localhost:8000` |

All three are optional. Without any one of them the backend boots normally, no email is sent, `/store/password-recovery/status` returns `{"available":false}` and the storefront shows "Password recovery is not available right now. Please try again later." with no form. None has a `NEXT_PUBLIC_` copy; do not add one.

Documented in `apps/backend/.env.template`. `deploy/docker-compose.yml` passes all three to the backend (default empty).

## Setting up Resend

These steps need the owner's own Resend account.

1. In Resend, verify the domain you will send from (DNS records) and create an API key.
2. Put `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (on the verified domain) and `STOREFRONT_URL` in `apps/backend/.env`.
3. Restart the backend.
4. Check `GET /store/password-recovery/status` returns `{"available":true}`. Recovery is available only when all three are set.
5. Request a reset on `/us/account/forgot-password` and confirm the email arrives and the new password works (this has not been verified; see Not verified).

## API reference

All wishlist routes need a customer token (401 without one, including with a bad body).

| Route | Body | Response |
| --- | --- | --- |
| `GET /store/customers/me/wishlist` | none | `{ product_ids }`, up to 200, newest first |
| `POST /store/customers/me/wishlist` | `{ product_id }` | `{ product_ids }`. Idempotent; an unknown or unpublished id is dropped |
| `DELETE /store/customers/me/wishlist/:product_id` | none | `{ product_ids }` |
| `POST /store/customers/me/wishlist/merge` | `{ product_ids }`, at most 100 ids | `{ product_ids }`. Duplicates, unknown and unpublished ids are dropped |
| `GET /store/customers/me/orders/:id/tracking` | none | `{ fulfillments: [{ id, canceled_at, labels: [{ tracking_number, tracking_url }] }] }`. 401 unauthenticated; 404 `{"message":"Order not found"}` for an unknown or not-owned order |
| `GET /store/password-recovery/status` | none | `{ available }` |

Validation: a non-string id, more than 100 merge ids, or an unrecognised body key (such as a client-sent `customer_id`) is rejected with 400.

## Protection model

- **Wishlist.** Scoped by `customer_id`, which always comes from the token (`req.auth_context.actor_id`), never from the body. A second customer sees nothing and cannot delete the first's items.
- **Tracking.** Scoped to the owner in the query filter; unknown and not-owned orders are indistinguishable (404).
- **Account pages.** Orders, profile, addresses and wishlist show the sign-in view when signed out. Server data calls go through `requireCustomerAuth`.
- **Guest order page.** `retrieveOrder` stays ungated so the order-confirmed page works for guests; it is protected by the unguessable order id.
- **Transfer actions and login/signup** keep their own result shapes with fixed text.

## Error texts

Every account failure text comes from `ACCOUNT_ERROR_MESSAGES` in `src/lib/util/account-errors.ts`; no backend or user-supplied text is shown.

| Code | Text shown |
| --- | --- |
| `invalid_credentials` | That email and password don't match. |
| `email_taken` | An account with this email already exists. |
| `weak_password` | Choose a password of at least 8 characters. |
| `reset_invalid` | This reset link is invalid or has expired. Request a new one. |
| `reset_unavailable` | Password recovery is not available right now. Please try again later. |
| `network` | We couldn't reach the store. Check your connection and try again. |
| `signed_out` | Please sign in to continue. |
| `address_failed` | We couldn't save that address. Please check the details and try again. |
| `transfer_failed` | We couldn't request that transfer. Please check the order ID and try again. |
| `transfer_action_failed` | We couldn't complete that transfer. The link may be invalid or expired. |
| `session_expired` | Please sign in again. |
| `profile_failed` | We couldn't save your changes. Please try again. |
| `unknown` | Something went wrong. Please try again. |

Other fixed texts: wishlist failure "We couldn't update your wishlist. Please try again."; wishlist empty state "Your wishlist is empty."; tracking before shipment "Tracking will appear here once your order ships."; reset request confirmation "If an account exists for that email, a reset link is on its way."

## Password reset flow

1. The customer submits an email on `/us/account/forgot-password`. The response is the same for a known and an unknown email.
2. Medusa creates a reset token, valid 15 minutes and single use. The subscriber emails the link `/us/account/reset-password?token=...&email=...`. The `/us/` prefix is hard-coded, so the link is US-only.
3. Medusa stores the notification payload, including the token, in its notification table for that period.
4. The subscriber has a per-process throttle of 5 minutes per address.
5. The reset page with no token or a bad token shows the `reset_invalid` text.

## Verification results

Verified in real Chrome on 2026-12-01 against a production build: storefront from a sibling copy on `:8000`, backend on `:9000` from this worktree, no Resend keys.

- Signed-out hard loads of `/us/account/orders`, `/profile`, `/addresses` and `/wishlist` show the sign-in view.
- Forgot-password shows "Password recovery is not available right now. Please try again later." with no form. The reset page with no token and with a bad token shows "This reset link is invalid or has expired. Request a new one."
- Guest wishlist heart toggles and persists across reload (`sc.wishlist.v1`).
- Registering through the UI lands on `/us/account` and merges the guest item into the account (guest storage emptied, wishlist page shows it). A second product hearted while signed in persists across reload and the wishlist page shows both. Un-hearting all shows "Your wishlist is empty." without a reload. A second browser context that signs in sees the same server-side list.
- A wrong password shows "That email and password don't match." and a retry after the error works. A signed-in visit to `/us/account/forgot-password` shows "You're already signed in." with no form. Logout returns to the sign-in view.
- Profile, addresses and orders pages render. No horizontal overflow at 360, 390, 768 and 1280 px on account, profile, addresses, orders, wishlist and cart. No page errors.
- Live API checks (earlier): wishlist routes 401 without a token including with a bad body; owner scoping; merge of 101 ids gives 400; a non-string gives 400; duplicates and unknown ids are dropped; add is idempotent; a body with `customer_id` is rejected 400. Tracking is 401 unauthenticated and 404 `{"message":"Order not found"}` for an unknown order. Recovery status is `{"available":false}` without keys.
- Tests at head: storefront Vitest 919 passing (130 files); backend wishlist module specs (9, run with `TEST_TYPE=integration:modules`); workflow, route, notification, subscriber, tracking and recovery-status unit specs passing; `tsc` 0 new errors.

## Not verified

- **The reset email being delivered and the new password working.** Needs Resend keys.
- **Tracking numbers and links for an owned order with real shipping labels.** No customer order exists in the dev DB; the route is unit-tested with a mocked graph only.
- **The Resend provider against the live Resend API.**
- **The local `feed` provider coexisting at boot with Resend enabled.** The shape matches Medusa's defaults and is unit-tested, but the backend was never booted with keys.
- **Real touch devices and other browsers.**
- **CI.**
- **A multi-instance backend.** The reset throttle is per process.
- **Soft client navigation between signed-in and signed-out slots.**

## Known limits and recorded rulings

- **A failed Resend send blocks a retry for 5 minutes.** The throttle records the attempt before the send. Found by final review and parked; the fix is to record after success.
- **Login and register fields clear after an error** (the email too), because of React 19 form reset.
- **Guest merge runs in the client `WishlistProvider`** when sign-in flips, not in the login action.
- **A failed merge leaves the guest ids in storage,** so the next customer to sign in on that device inherits them.
- **Forgot and reset pages live under the `@login` slot** because the account layout renders only one slot.
- **`retrieveOrder` stays ungated** for the guest order-confirmed page.
- **Transfer actions and login/signup keep their own result shapes** with fixed text.
- **The reset link hard-codes `/us/`.**
- **Per-button optimistic wishlist state** can briefly disagree between two hearts of the same product.
- **Recently viewed products** already existed (Phase 5) and were not changed.

## Owner steps

- Supply Resend keys and `STOREFRONT_URL` to enable recovery, then re-test the flow end to end.
- Create a shipped test order to see tracking.
- Switch the GitHub default branch to `main` (still pending from earlier phases).
- Push when ready.
