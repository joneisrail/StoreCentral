# Storefront Theme Stage 6: Cart, Checkout, Account, Orders, Fragrance and Error Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the theme redesign: fix the shared `Button` (shape and 44 px size), then give the cart, checkout (including the Stripe card form), account, order, fragrance hub/finder, 404 and error pages the same dark/light editorial look as the rest of the site, and stop linking to pages that do not exist.

**Architecture:** All of these pages already use the stage 1 tokens, so they are readable in both modes, but they keep older layouts, `ui-*` classes, `lg:` shrink patterns and a few dead links. Stage 6 is a visual pass: shared pieces first (`Button`, form `Input`/`NativeSelect`/`Radio` controls), then page by page. No data fetching, route, cart, checkout, payment, auth or order logic changes. The Stripe `PaymentElement` gets an `appearance` built from the active mode's colours so it is not a white box on the dark page.

**Tech Stack:** Next 15.5, React 19, Tailwind 3 with the stage 1 tokens, Headless UI, `@stripe/react-stripe-js`, Vitest (jsdom via `// @vitest-environment jsdom` and `src/test/render.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` (stage 6 of 6).

## Global Constraints

- No change to cart, checkout, payment, address, shipping, discount, auth, account, order, search or data-fetching logic, routes or server actions. The existing Vitest suite stays green; `npx tsc --noEmit`, `next lint` and a production build from the sibling copy (`C:\Users\jonei\sc-build\storefront`; run robocopy from PowerShell: `robocopy <worktree>\apps\storefront C:\Users\jonei\sc-build\storefront /MIR /XD node_modules .next StoreCentral .audit /XF package.json tsconfig.tsbuildinfo`, exit code < 8 is success; `unset NODE_ENV`) must pass.
- Stage 1 Tailwind token names only (`ivory`, `paper`, `charcoal`, `warm-grey`, `line`, `line-strong`, `gold`, `gold-deep`, `error`, `success`, `on-gold`, `on-photo`); no hard-coded colours (`no-hardcoded-colors.test.ts`). The one exception is the Stripe `appearance` object, which needs literal colour strings: read them at runtime from the page's CSS variables (`getComputedStyle(document.documentElement).getPropertyValue("--sc-...")`) so there are no colour literals in the source; the colour guard must stay green.
- Tailwind `small` and `lg` are BOTH 1024px: use only `small:` for the desktop breakpoint on any one element (never both). Existing `lg:min-h-0`-style shrinks on controls make 44 px targets 32 px on desktop: remove them from interactive controls (links, buttons, inputs, selects, radios).
- Real data and real pages only: do not add links to pages that do not exist. Today these are dead: `/content/privacy-policy` and `/content/terms-of-use` (register form), `/customer-service` (account layout), `/contact` (order help). The owner will supply About, Contact, shipping, returns, privacy and terms text later. Until then those links are not rendered (the consent sentence stays as plain text); when a page exists the owner sets it in one content file (Task 2). No invented policy, shipping or payment claims.
- Motion only under `motion-safe:`; 44 px tap targets; axe zero violations on the audited pages at 5 widths in both modes; no horizontal overflow at 320 px.
- Headings: one `h1` per page in `font-serif font-light`; section headings `h2`; no skipped levels.
- Windows, CRLF working copies; write LF, let git normalise.

## Review Focus

- The full buying flow still works end to end: add to cart, cart (quantity change, remove, discount code field), checkout address step, delivery step, payment step reaching the (unavailable or available) payment UI; the audit flow script `apps/storefront/scripts/audit/flows.mjs` is the regression check.
- Stripe card form in dark and light: readable fields, visible focus, errors visible; with no Stripe keys (this machine) the "payment unavailable" message still shows and looks right.
- Forms: every input has a visible label and a visible error state in both modes; required/invalid states use `text-error` plus an icon or text (not colour alone); autofill does not turn fields white-on-white in dark mode.
- Empty states: empty cart, no orders, no addresses, empty wishlist, signed out: each looks intentional, with a clear next action.
- Dead links: none left in rendered output (grep rendered HTML of register, account, order pages).
- Very long names/addresses/emails at 320 px: wrap or truncate, no overflow.

---

### Task 1: Button shape and size, form controls, `lg` shrink sweep

**Files:**
- Modify: `apps/storefront/src/modules/common/components/ui/index.tsx` (`Button` and its tests), `common/components/input/index.tsx`, `native-select/index.tsx`, `radio/index.tsx`, `checkbox/index.tsx`, `dropdown-menu/index.tsx`, `modules/home/components/announcement-bar/index.tsx`, `modules/home/components/editorial/index.tsx`, `modules/checkout/components/discount-code/discount-code.test.tsx` and any test asserting the changed classes
- Modify: the hacks left by stages 4 and 5: `modules/store/components/store-hits/quick-add.tsx` (`!h-11 !min-h-[44px]`), `modules/products/components/product-actions/index.tsx` and `buy-now-button.tsx` (`!rounded-soft`, `h-11` overrides), review form buttons under `modules/products/components/reviews/`

**Interfaces:**
- Produces: `Button` keeps its props (`variant`, `size`, `isLoading`, native props) and gains no new ones. New contract: base shape is `rounded-soft` (not `rounded-base`); every size is at least 44 px at ALL widths using `min-h`, not fixed heights: `small` `min-h-[44px] px-3 text-sm`, `medium` `min-h-[44px] px-4`, `large` `min-h-[48px] px-6 text-lg`; no `lg:min-h-0` and no `h-8`/`h-10`/`h-12` fixed heights. Callers that forced `!h-11`, `!min-h-[44px]`, `!rounded-soft` drop those overrides. `Input`, `NativeSelect`, `Radio`, `Checkbox` keep props and test ids; their desktop height shrinks (`lg:` patterns) are removed so targets stay 44 px.

- [ ] **Step 1: Write failing tests.** `Button`: each size renders `min-h-[44px]` (48 for large) and none of `lg:min-h-0`, `h-8`, `h-10`, `h-12`; base class contains `rounded-soft` and not `rounded-base`; `isLoading` disables and shows "Loading..."; variants keep their colour classes. `QuickAdd` and the product buttons: no `!` utility classes remain in their class strings. Inputs/selects/radios: no `lg:min-h-0`/`lg:h-` shrink classes. Run: `npx vitest run src/modules/common src/modules/store src/modules/products` (expect FAIL on the new assertions).
- [ ] **Step 2: Implement.** Change `Button`; remove the hacks from callers; sweep the other eight files from `grep -rln "lg:min-h-0" src` (keep decorative or non-interactive uses only with a comment). Update tests that asserted the old classes.
- [ ] **Step 3: Run `npx vitest run` (whole suite), `npx tsc --noEmit`, `npx next lint`, `npx vitest run src/styles`: PASS.**
- [ ] **Step 4: Commit** `refactor(storefront): button shape and 44px sizes, drop lg shrink patterns`.

---

### Task 2: Dead links and the site-pages content file

**Files:**
- Create: `apps/storefront/src/lib/content/site-pages.ts`, `site-pages.test.ts`
- Modify: `apps/storefront/src/modules/account/components/register/index.tsx`, `modules/account/templates/account-layout.tsx`, `modules/order/components/help/index.tsx` and their tests; `docs/storefront/PRODUCT_PAGE.md` or a new `docs/storefront/SITE_PAGES.md` (owner guide)

**Interfaces:**
- Produces: `export type SitePageKey = "contact" | "privacy" | "terms" | "customerService"`; `export const sitePages: Record<SitePageKey, string | null>` with every value `null` by default; `export const getSitePageHref = (key: SitePageKey, pages = sitePages): string | null` returning a trimmed value that starts with `/` (internal path) and is not blank, otherwise `null`.
- Behaviour: the register form's consent sentence renders the privacy and terms links only when `getSitePageHref` returns a value, otherwise the same sentence as plain text without link markup; the account layout's "Got questions?" block (links to `/customer-service`) renders only when `customerService` is set; the order `Help` block's Contact links render only when `contact` is set and the whole block renders nothing when none are set.

- [ ] **Step 1: Write failing tests.** `getSitePageHref`: null for default, for blank, for a value not starting with `/`, and the trimmed path for `"/pages/contact"`. Register: default renders the consent text and NO anchor to `/content/...`; with a mocked privacy and terms href, anchors appear with those hrefs. Account layout: default renders no "Got questions?" block; with a mocked `customerService` it does. Order `Help`: default renders nothing; with `contact` set it renders the contact link.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement,** mocking `@lib/content/site-pages` in the component tests. Document in the owner guide how to set each page once the page exists.
- [ ] **Step 4: Run tests, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `fix(storefront): stop linking to pages that do not exist`.

---

### Task 3: Cart and cart dropdown

**Files:**
- Modify: `apps/storefront/src/modules/cart/templates/index.tsx`, `items.tsx`, `summary.tsx`, `preview.tsx`, `modules/cart/components/*` (`item`, `empty-cart-message`, `sign-in-prompt`, `cart-item-select`), `modules/layout/components/cart-dropdown/index.tsx`, `modules/common/components/cart-totals`, `modules/common/components/line-item-*`, `modules/common/components/delete-button`, `modules/checkout/components/discount-code` (classes and markup only) and their tests where markup assertions force it

**Interfaces:**
- No prop, hook, action or test-id changes (the audit scripts use `cart-subtotal`, `product-row`, `product-select-button`, `product-delete-button`, `empty-cart-message`, `checkout-button`, `nav-cart-link`). Visual contract: page `h1` "Cart" in `font-serif font-light text-4xl`; two-column layout from `small:` (items left, sticky summary right at `small:top-[calc(72px+1.5rem)]`), one column below; line items separated by hairlines with a square thumbnail frame (`border border-line bg-paper`), serif title, muted variant text, quantity select and remove control at 44 px; summary as a `bg-paper border border-line rounded-soft` panel with serif "Summary", totals rows, discount field, and a full-width primary checkout button; the empty cart as a centred serif message with a "Continue shopping" link to `/store`; the sign-in prompt as a bordered note, not a loud banner; cart dropdown (header) restyled to match (hairlines, serif title, 44 px targets, visible focus), same open/close behaviour.

- [ ] **Step 1: Write failing tests** for semantics the restyle touches: page has exactly one `h1`; empty cart shows the message and a link to `/store`; the checkout button link/target is unchanged; quantity and remove controls have accessible names; the line item thumbnail has empty alt when the title is adjacent (or a name alt) as today. Keep every existing test passing.
- [ ] **Step 2: Run, expect FAIL** where assertions are new.
- [ ] **Step 3: Implement** the restyle (classes and markup only).
- [ ] **Step 4: Run `npx vitest run src/modules/cart src/modules/layout src/modules/checkout src/modules/common`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial cart page and cart dropdown`.

---

### Task 4: Checkout (steps, forms, shipping, payment, summary)

**Files:**
- Modify: `apps/storefront/src/modules/checkout/templates/checkout-form`, `checkout-summary`, `modules/checkout/components/*` (`addresses`, `address-select`, `billing_address`, `country-select`, `discount-code`, `error-message`, `payment`, `payment-button`, `payment-container`, `payment-wrapper`, `review`, `shipping`, `shipping-address`, `submit-button`), `app/[countryCode]/(checkout)/layout.tsx` and `checkout/page` markup only, `modules/common/components/modal`/`radio`/`input` as needed; tests only where markup assertions force it
- Modify: `apps/storefront/src/modules/checkout/components/payment-wrapper/stripe-wrapper.tsx`

**Interfaces:**
- No prop, action, step logic or test-id changes (audit flow uses `shipping-first-name-input` ... `submit-address-button`, `delivery-option-radio`, `submit-delivery-option-button`, `payment-unavailable`). Visual contract: checkout header (minimal, logo link back to cart and home, no full site nav as the layout does today), step headings in serif with a numbered/checked state (`aria-current="step"` on the active step is optional only if it needs no logic change), completed steps summarised in a hairline row with an "Edit" link/button; address, contact and shipping fields as dark editorial inputs (`bg-paper`, `border-line-strong`, `rounded-soft`, visible labels, 44 px), validation and server errors in `text-error` with `role="alert"` kept; delivery options as selectable bordered rows (the stage 1 radio fix stays); payment method rows as bordered options; order summary panel on the right (sticky from `small:`) matching the cart summary.
- Stripe: `StripeWrapper` builds `options.appearance` from the active mode: `{ theme: document colour mode === dark ? "night" : "stripe", variables: { colorPrimary, colorBackground, colorText, colorDanger, fontFamily, borderRadius }, rules? }` with every colour read at runtime from `--sc-gold-deep`, `--sc-paper`, `--sc-charcoal`, `--sc-error` via `getComputedStyle`; font from `--font-sans`'s resolved family; border radius matching `rounded-soft`. Because `Elements` ignores changed options after mount, keep the existing `key={clientSecret}` and add the colour mode to the key so toggling the mode remounts it (guard so typed card data is not lost needlessly: the mode switch is rare and happens before card entry in practice, say so in a comment). Put the appearance builder in `src/modules/checkout/components/payment-wrapper/stripe-appearance.ts` as a pure function `buildStripeAppearance(read: (name: string) => string, mode: "dark" | "light")` with a test.

- [ ] **Step 1: Write failing tests.** `buildStripeAppearance`: given a fake `read` returning values for the four variables, returns `theme: "night"` for dark and `"stripe"` for light, passes the colours through, never returns undefined values (falls back to the theme defaults when a variable is blank). Checkout: the delivery option row exposes a labelled radio; error messages keep `role="alert"`; the step edit controls keep their test ids; the payment-unavailable message keeps its test id. Keep every existing test passing.
- [ ] **Step 2: Run, expect FAIL** where new.
- [ ] **Step 3: Implement.** Do not change step state, form submission, server actions or Stripe confirmation logic.
- [ ] **Step 4: Run `npx vitest run src/modules/checkout src/modules/cart src/modules/common src/app`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial checkout with themed Stripe card form`.

---

### Task 5: Account, orders and order confirmation

**Files:**
- Modify: `apps/storefront/src/modules/account/**` (`templates/account-layout.tsx`, `login-template.tsx`, `signed-out.tsx`, `components/account-nav`, `account-info`, `address-book`, `address-card`, `forgot-password`, `login`, `order-card`, `order-overview`, `overview`, `profile-*`, `register`, `reset-password`, `transfer-request-form`, `verify-account`), `modules/order/**` (`templates/order-completed-template.tsx`, `order-details-template.tsx`, `components/*`), `modules/wishlist/components/*` (wishlist page cards), `app/[countryCode]/(main)/account/**` and `order/[id]` markup only; tests only where markup assertions force it

**Interfaces:**
- No prop, action, auth or data changes; the audit scripts use `register-button`, `logout-button`, `welcome-message`, `login-page`, `register-page`, `sign-in-button`, `login-error-message`, `register-error`, `register-verification-message`, `orders-wrapper`, `account-page`, `email-input`, `password-input`, `first-name-input`, `last-name-input`. Visual contract: auth pages (login, register, forgot, reset, verify) as a centred narrow card (`max-w-md`, `bg-paper border border-line rounded-soft p-8`) with serif `h1`; the account layout as a side nav (hairline list, current page marked with `aria-current="page"` and a gold-deep left rule) plus content, one column on phones with the nav as a horizontally scrollable pill row; overview, profile and address forms as dark editorial fields with section headings and hairline dividers; orders list as hairline rows (order number, date, status badge in tokens, total), empty state with a "Start shopping" link; order detail and confirmation pages: serif `h1`, status, items with thumbnails, address and payment blocks as labelled hairline sections, totals; the wishlist page cards use the stage 4 card; Task 2's content-file behaviour for the dead links is kept.

- [ ] **Step 1: Write failing tests** for semantics the restyle touches: the account nav marks exactly one current item with `aria-current="page"`; the orders empty state shows a link to `/store`; auth forms keep labels linked to inputs (`getByLabelText`-style assertions) and error `role="alert"`; the order confirmation page has one `h1`. Keep every existing test passing.
- [ ] **Step 2: Run, expect FAIL** where new.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npx vitest run src/modules/account src/modules/order src/modules/wishlist src/app`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial account, orders and order pages`.

---

### Task 6: Fragrance hub and finder, 404 and error pages, leftovers

**Files:**
- Modify: `apps/storefront/src/modules/fragrance/templates/hub.tsx`, `finder.tsx`, `family-page.tsx`, `modules/fragrance/components/family-tile/index.tsx`, `finder-form/index.tsx` and their tests only where markup assertions force it
- Modify: `apps/storefront/src/app/not-found.tsx`, `app/[countryCode]/(main)/not-found.tsx`, `app/[countryCode]/(checkout)/not-found.tsx`, `app/[countryCode]/(main)/cart/not-found.tsx` (if present), `app/[countryCode]/(main)/error.tsx`, `app/global-error.tsx`; remaining `min-h-[calc(100vh-64px)]` uses (header is 72 px: use 72); remove the undefined `product-page-constraint` class from `related-products` and `recently-viewed`

**Interfaces:**
- No logic changes. Visual contract: hub and finder headings as serif `h1` with `SectionHeader`-style hairline; `FamilyTile` focus ring uses `focus-visible:ring-offset-ivory` (no white halo in dark mode) and keeps its 44 px target and `familyHref`; finder form fields as dark editorial controls with visible labels and a clear "Show results" primary button; 404 pages: centred serif "Page not found" with a short neutral line, links to Shop and Home, same on all three variants; error pages: serif message, a "Try again" button (existing `reset`) and a home link, nothing technical shown.

- [ ] **Step 1: Write failing tests.** 404 renders one `h1` and links to `/store` and `/`; the family tile's focus classes include the ivory ring offset; the finder form keeps its labelled controls; no element in the related/recently-viewed sections carries `product-page-constraint`. Keep existing tests passing.
- [ ] **Step 2: Run, expect FAIL** where new.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npx vitest run src/modules/fragrance src/modules/products src/app`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): fragrance, 404 and error pages in the editorial style`.

---

### Task 7: Docs, build, live verification

**Files:**
- Modify: `docs/storefront/DESIGN_SYSTEM.md` (Button contract, forms, cart, checkout, account, orders, fragrance and error pages, Stripe appearance note, site-pages content key), `docs/storefront/IMPLEMENTATION_PLAN.md` (Theme row: stage 6 done, redesign complete), `docs/storefront/SITE_PAGES.md` (owner guide from Task 2 if not created there)

- [ ] **Step 1: Full gates**: `npx tsc --noEmit`, `npx next lint`, `npx vitest run` (all pass).
- [ ] **Step 2: Build and run** from the sibling copy per Global Constraints, restart `:8000` (`npx next start -p 8000`, clear `.next/cache/fetch-cache` first).
- [ ] **Step 3: Live checks** with Playwright against `:8000` in dark and light at 320, 390, 768 and 1280 px: the full flow cart, checkout address, delivery, payment step (the audit script `apps/storefront/scripts/audit/flows.mjs` creates a throwaway customer and walks it: run it as the regression check and report pass counts); screenshots viewed with the Read tool of: cart (empty and with an item), checkout at each step, the payment step in both modes (payment-unavailable message since there are no Stripe keys; for the Stripe card form itself mount a TEMPORARY test route or unit-level check that `buildStripeAppearance` output is applied, and describe what was and was not verified), login, register, forgot password, account overview, orders (empty and with the order if any), addresses, profile, wishlist, order confirmation if one can be reached, fragrance hub, finder, a 404 URL, and an error page if one can be triggered safely; check no dead links render (grep rendered HTML of register, account and order pages for `/content/`, `/customer-service`, `/contact`); no horizontal overflow; fix visual problems found.
- [ ] **Step 4: Accessibility audit** (`AUDIT_MODE=dark` and `light`, all audited pages including cart, checkout, account and sign-in): zero violations; fix any.
- [ ] **Step 5: Docs and commit** `docs(storefront): theme stage 6, redesign complete` plus any fixes as their own commits.

---

## Self-review

- Spec coverage (stage 6): cart, checkout, account, order pages, fragrance hub and finder, footer (already done outside the stages), 404 (T3-T6), "restyled with the same tokens; no layout rework beyond what the tokens need" (visual pass only). Added by this plan because earlier stages left them: Button shape and 44 px sizes, the `lg:min-h-0` sweep, dead links, Stripe dark mode.
- Types: `getSitePageHref`/`sitePages` (T2) are used only by T2 components and T5 keeps them; `buildStripeAppearance` (T4) is used only by `StripeWrapper`.
- Proportion: tasks specify signatures, test assertions and values; bodies are left to the implementer. Seven tasks because the surface (checkout and account) is large; each is classes-and-markup except T2 and the Stripe appearance builder.
