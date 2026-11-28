# Storefront Phase 8: Cart and Checkout

Brief: `apps/storefront/CLAUDE.md`, Phase 8. Decision record: `docs/storefront/IMPLEMENTATION_PLAN.md` ("Test with the real provider; never simulate payment").

## What was found (probed on the live backend, 2026-11-28)

- The storefront already has the starter's cart drawer (`cart-dropdown`), cart page, checkout steps (addresses, shipping, payment, review), discount-code box, order confirmation and the Stripe payment return route (`/api/payment-return`). They call real Medusa APIs.
- A throwaway cart works: create, add a variant (total 44.50), and the US region offers "US Standard Shipping" (10), "US Express Shipping" (20) and "EasyPost USPS Priority" (priced by EasyPost, so it needs `EASYPOST_API_KEY`).
- Correction to an earlier statement: the US region is linked to `pp_system_default`, the only payment provider the backend knows. (`GET /store/regions` does not expand `payment_providers`, which looked like "none".) `pp_system_default` marks a payment as authorized without charging anyone: it is a simulated payment, which the brief forbids on the storefront.
- The backend has no Stripe registration: `apps/backend/medusa-config.ts` registers no payment module, and no backend source mentions Stripe. The package exists (`@medusajs/payment-stripe` 2.21.2, source under `packages/modules/providers/payment-stripe`) and the storefront already has the Stripe form (`payment-wrapper/stripe-wrapper.tsx`, `NEXT_PUBLIC_STRIPE_KEY`).
- Nothing in the backend captures payments, so a Stripe intent left in the default "authorize only" mode would never be charged.
- `pp_system_default` may be used by other channels on the same region (the POS app, seller-hub), so it must not be removed from the region.

## Goal

A shopper can add a variant to the cart, change or remove it, apply a discount, choose shipping, enter details, pay by card through Stripe (test mode first), and get an order created through Medusa, with errors shown as fixed, friendly text. Success is the brief's acceptance list, proven in a real browser with Stripe test cards.

## Decisions (owner: "take all recommended")

- **Provider:** Stripe, test mode first. Keys are supplied by the owner in env files (backend: secret key and webhook secret; storefront: publishable key). Never in the repository, the chat or `NEXT_PUBLIC_*` other than the publishable key.
- **Registration is conditional:** the Stripe provider is registered only when `STRIPE_API_KEY` is set, so the backend still boots without Stripe keys (unlike Meilisearch, cards are optional for development, POS and the other channels). Without keys the storefront says payments are unavailable; it never falls back to a fake payment.
- **Capture:** automatic (`capture: true`). Nothing in the backend captures, and authorisations expire in about 7 days; refunds go through the admin as usual.
- **`pp_system_default` stays registered and linked** (other channels use it); the storefront payment step lists only Stripe-like providers and never offers `pp_system_default`.
- **Region link** through an idempotent script (`apps/backend/src/scripts/setup-stripe-payments.ts`), run once per environment, adding `pp_stripe_stripe` to the US region next to `pp_system_default`.
- **No new payment methods:** cards only (Stripe Payment Element as the starter does); wallets, PayPal, iDEAL, Bancontact are out of scope.

## Design

1. **Backend.** `medusa-config.ts` registers the payment module with the Stripe provider when `STRIPE_API_KEY` is present: options `apiKey`, `webhookSecret` (`STRIPE_WEBHOOK_SECRET`), `capture: true`, and re-declares the system default provider (Medusa replaces the default module list when a module entry is given, as with the fulfillment module in this config; verified in the first plan task). `.env.template` documents `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` (backend only). Webhook endpoint: Medusa's `/hooks/payment/stripe_stripe`; local testing uses the Stripe CLI (`stripe listen --forward-to localhost:9000/hooks/payment/stripe_stripe`).
2. **Storefront payment step.** Show only providers for which `isStripeLike(provider_id)` holds; if none exist, show "Card payments are not available right now. Please try again later." and disable placing the order. The Stripe form uses the publishable key; the place-order button is disabled while a payment is pending.
3. **Errors.** Fixed, friendly text for each failure class: card declined, authentication failed, expired card, incorrect details, insufficient stock at completion, shipping not available for the address, discount code invalid or expired, cart expired or already completed, network failure; any unknown error becomes one generic text. No raw `error.message`, Stripe error object or Medusa message reaches the page. Server actions return result objects instead of throwing (production masks thrown errors).
4. **Cart behaviour.** The cart id lives in the existing cookie; persistence across reload, tab and sign-in is verified. Quantity changes respect stock (`inventory_quantity`/backorder rules), variants stay distinct lines, removing the last line shows the empty state, the drawer and page show the same totals.
5. **Look.** The cart drawer, cart page and every checkout step use the Phase 2 tokens (ivory, paper, charcoal, warm-grey, line, gold) and `font-serif` headings; touch targets at least 44 px; no leftover default Medusa UI colours.
6. **Discount codes.** The existing box is verified end to end with a real promotion created in the admin for testing (not committed); invalid and expired codes show friendly text.
7. **Shipping.** Standard and Express verified; the EasyPost option is verified only if `EASYPOST_API_KEY` is configured, otherwise reported as not verified.
8. **Order confirmation.** The confirmation page shows items, totals, address and shipping from the Medusa order, and the order exists in the admin with a captured payment.
9. **Docs.** `docs/storefront/CHECKOUT.md`: architecture, env variables, how to run Stripe locally (test cards, CLI), the error table, verification results and "Not verified".

## Error handling

- Missing Stripe keys: backend boots, storefront shows the unavailable message, nothing is simulated.
- Stripe outage or timeout: the cart is kept; the shopper can retry; no order is created without a succeeded or authorised Stripe payment.
- Double submit: place-order is idempotent per cart (button disabled, server action guarded), and completing an already-completed cart redirects to its confirmation.

## Testing and acceptance

- Unit and component tests for the error mapper, the payment-step provider filter, the unavailable state and the place-order guard; backend test for the conditional provider registration (config built from env with and without the key).
- Real Chrome, production build, Stripe test mode (needs the owner's test keys): add, quantity, remove, reload persistence, two different variants, drawer vs page totals, discount (valid, invalid), shipping choice changes the total, card `4242 4242 4242 4242` succeeds and creates an order in Medusa with a captured payment, `4000 0000 0000 0002` shows the declined text, the 3D Secure card `4000 0025 0000 3155` completes after authentication, a double click creates one order, the confirmation page renders.
- Without keys: everything up to the payment step is verified, and the report says the payment steps are not verified.

## Out of scope

Wallets and other payment methods, saved cards, taxes configuration, order emails, guest-to-account conversion and account areas (Phase 9), address autocomplete, subscriptions, multi-region currencies beyond the existing US region.
