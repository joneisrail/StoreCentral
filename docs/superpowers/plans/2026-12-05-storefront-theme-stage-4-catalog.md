# Storefront Theme Stage 4: Catalog Cards, Quick View and Listing Toolbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give product cards the ai-fragrance look (brand line, serif title, price and sale price, badges, wishlist heart, an add-to-cart/quick-view action that reveals on hover and stays visible on touch), add a quick-view panel that lets a shopper pick a variant and add to cart without leaving the listing, and restyle the listing toolbar, filters, chips, pagination and empty states in the dark editorial style.

**Architecture:** `ProductCardView` (`src/modules/products/components/product-preview/index.tsx`) is the single card used by the catalog (`CatalogCard`), the home rails and related products; it takes `badges`, `actions`, `footer`. Stage 4 restyles it, adds an optional `brand` line, and gives `CatalogCard` a quick-view trigger that opens a client `QuickView` dialog. The dialog loads the product on demand through one server action (`getQuickViewProduct`) that reuses the existing product listing data function, and adds to cart through the existing `addLineAction`. The listing (`StoreTemplate` and `store-refinements`) keeps all InstantSearch state, URL routing and behaviour; only markup classes and spacing change.

**Tech Stack:** Next 15.5, React 19, Tailwind 3 with the stage 1 tokens, Headless UI Dialog (already used by `@modules/common/components/modal`), react-instantsearch, Vitest (jsdom via `// @vitest-environment jsdom` and `src/test/render.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` (stage 4 of 6).

## Global Constraints

- No change to search, filter, sort or pagination behaviour or URL state; no change to cart or checkout logic (quick view adds through the existing `addLineAction`); no new dependency. The existing Vitest suite stays green; `npx tsc --noEmit`, `next lint` and a production build from the sibling copy (`C:\Users\jonei\sc-build\storefront`, `robocopy /MIR /XD node_modules .next StoreCentral .audit /XF package.json tsconfig.tsbuildinfo`, `unset NODE_ENV`) must pass.
- Stage 1 Tailwind token names only (`ivory`, `paper`, `charcoal`, `warm-grey`, `line`, `line-strong`, `gold`, `gold-deep`, `error`, `on-gold`, `on-photo`); no hard-coded colours (`no-hardcoded-colors.test.ts`). `font-serif` for names and headings, `font-sans` for UI.
- Tailwind `small` and `lg` are BOTH 1024px: use only `small:` for the desktop breakpoint on any one element (never `lg:` and `small:` together); `xsmall` is 512, `md` 768, `medium` 1280.
- Real data only. The brand line shows only when the hit or product has a brand; a size line is not added (the catalog hit carries no size data; the variant list shows sizes inside quick view). No fake ratings, stock numbers or "authentic" claims.
- Motion only under `motion-safe:`; no layout-shifting animation (transform and opacity only). Hover-revealed controls must also be reachable and visible on keyboard focus (`focus-within`) and on touch devices (always visible below 1024px).
- 44 px tap targets; axe zero violations on the audited pages at 5 widths in both modes; no horizontal overflow at 320 px; dialogs trap focus, close on Escape, restore focus to the opener and have an accessible name.
- `ReserveResultsSpace` and any skeletons must match the new card heights so the results area does not jump when hits load.
- Windows, CRLF working copies; write LF, let git normalise.

## Review Focus

- Sold-out product, product with one variant, product with many variants, product with no image, product with no price, very long title and long brand name at 320 px: no overflow, no clipped text, no broken layout, correct action (Sold out / Add to cart / Choose options or quick view).
- Quick view on slow or failed load: spinner then a visible error with a link to the full product page; closing mid-load does not leave a stale result or a state update after unmount; opening a second product after the first shows the second.
- Quick view add to cart: the same errors and success toast as `QuickAdd`; only enabled when a purchasable variant is chosen; the cart badge in the header and bottom bar updates (`router.refresh()` as `QuickAdd` does) and the dialog does not stay open on top of a stale page.
- Hover-revealed action: not the only way to reach the action (keyboard focus, touch, list layout).
- Filters, chips, sort, view toggle, pagination and the "no results" state all still work, are keyboard reachable and look right in both modes.

---

### Task 1: Card restyle (`ProductCardView`, `CatalogCard`)

**Files:**
- Modify: `apps/storefront/src/modules/products/components/product-preview/index.tsx`, its test(s) (find with `grep -rl ProductCardView src`), `product-preview/price.tsx` if the price styling lives there
- Modify: `apps/storefront/src/modules/store/components/store-hits/catalog-card.tsx`, `catalog-card.test.tsx`, `quick-add.tsx` (markup/classes only), `quick-add.test.tsx` if needed
- Modify: `apps/storefront/src/modules/store/components/reserve-results-space.tsx` and test if card heights change its constants

**Interfaces:**
- Produces: `ProductCardViewProps` gains `brand?: string | null` (rendered above the title as a small uppercase `text-warm-grey` line, truncated to one line, only when non-empty after trim). Existing props, test ids (`product-wrapper`, `product-thumbnail`, `product-title`, `product-badge`, `product-actions`, `product-footer`) and the grid/list `layout` prop stay. `CatalogCard` passes `brand={hit.brand?.[0]}`.
- Visual contract: image in a `bg-paper` frame with a fixed aspect (4:5 or the existing thumbnail ratio, do not change image sizes/`sizes` strings without reason), hairline `border-line`, hover zoom 1.03 on the image under `motion-safe:`; badges as small pills (Sale in `text-gold-deep`, Sold out muted); price row: sale price in `text-charcoal`, original struck through in `text-warm-grey`; the footer action (Add to cart / Choose options / Sold out) is hidden-by-opacity below the image on `small:` until card hover or `focus-within`, and always visible below 1024px and in the list layout.

- [ ] **Step 1: Write failing tests.** `ProductCardView`: with `brand="Lattafa"` a brand line renders above the title; blank or missing brand renders no brand element; a sale (`originalPriceLabel`) renders the original in a strike-through element (`line-through`) and the current price; badges render as before; a `footer` is present in the DOM in grid and list layouts (reachable by keyboard: not `display:none`, hidden only via opacity/visibility-neutral classes `small:opacity-0 small:group-hover:opacity-100 small:focus-within:opacity-100` on the footer wrapper, not `invisible`/`hidden`); `layout="list"` keeps the footer always visible. `CatalogCard`: brand from `hit.brand[0]` flows through; a hit without brand renders no brand line. Existing assertions keep passing.
- [ ] **Step 2: Run, expect FAIL** (`npx vitest run src/modules/products src/modules/store/components/store-hits`).
- [ ] **Step 3: Implement.** Card wrapper gets the `group` class so the footer wrapper can reveal on hover; the link keeps its focus ring; long titles clamp to 2 lines, long brand names truncate. Update `ReserveResultsSpace` constants if the card height changed (measure live in Task 4).
- [ ] **Step 4: Run tests, `npx tsc --noEmit`, `npx next lint --dir src/modules`, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial product card with brand line and revealed action`.

---

### Task 2: Quick view dialog

**Files:**
- Create: `apps/storefront/src/lib/data/quick-view.ts` (server action), `quick-view.test.ts`
- Create: `apps/storefront/src/modules/store/components/quick-view/index.tsx`, `quick-view.test.tsx`
- Modify: `apps/storefront/src/modules/store/components/store-hits/catalog-card.tsx`, `catalog-card.test.tsx` (trigger)

**Interfaces:**
- Consumes: `listProducts` from `@lib/data/products` (server), `getRegion`/`retrieveRegion` from `@lib/data/regions`, `addLineAction` from `@lib/data/checkout-actions`, the variant/option helpers used by `src/modules/products/components/product-actions` (read `option-select.tsx` and `index.tsx` first and reuse its option-selection logic or helper functions rather than copying; if it cannot be reused as a component, extract the pure option/variant matching helper to `@lib/util/` with its own tests and use it from both), `Modal` from `@modules/common/components/modal`, `useToast`.
- Produces:
  - `"use server"` `getQuickViewProduct(args: { handle: string; countryCode: string }): Promise<{ ok: true; product: HttpTypes.StoreProduct } | { ok: false; error: string }>`: fetches one product by handle with `*variants.calculated_price`, `+variants.inventory_quantity`, options and images (the fields the product page uses), never throws, returns a generic error message on failure, no secrets in the message.
  - `export default function QuickView(props: { handle: string; title: string; open: boolean; onClose: () => void; countryCode: string }): JSX.Element`: a dialog (accessible name = product title, focus trapped, Escape closes, focus returns to the opener) that on first open loads the product, shows loading state, then the large image, brand, title, price (updates with the selected variant), option selectors (only when the product has more than one variant), a quantity of 1, an Add to cart button and a "View full details" link to `/products/<handle>`. Add uses `addLineAction({ variantId, quantity: 1, countryCode })`, same toasts and error mapping as `QuickAdd`, then `router.refresh()` and closes the dialog on success. Sold-out variants are not selectable or the button is disabled with "Sold out". Failure to load shows an error message and the details link.
  - `CatalogCard` shows a quick-view icon button (`aria-label="Quick view: <title>"`, 44 px) overlaid on the image corner opposite the heart, only for products that are in stock; it opens `QuickView`. The heart and the quick-view button must not overlap the badges (reuse the card's right/left inset constants).

- [ ] **Step 1: Write failing tests.** `quick-view.test.ts` (action): returns `{ok:true, product}` for a product, `{ok:false}` and no throw when `listProducts` rejects or returns no product, passes the handle and region through. `quick-view.test.tsx`: closed renders nothing; opening triggers one load; loading then content (title, price, details link `/products/<handle>`); load error shows the message and the link; choosing a variant changes the price and enables Add; Add calls `addLineAction` with the chosen variant id and closes on success, shows the error toast on failure; Escape closes; closing mid-load and reopening another handle shows the second product (no stale state); a single-variant product shows no option selects and Add is enabled. `catalog-card.test.tsx`: the quick-view button exists for in-stock hits, absent for `in_stock === false`, and click opens the dialog (mock `QuickView`).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the action, the component and the trigger. Guard against state updates after unmount or after the handle changed (request id ref).
- [ ] **Step 4: Run tests, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): quick view dialog for catalog cards`.

---

### Task 3: Listing toolbar, filters, pagination and empty state

**Files:**
- Modify: `apps/storefront/src/modules/store/templates/index.tsx`, `store-template.test.tsx`, `store-template-locked.test.tsx`
- Modify: `apps/storefront/src/modules/store/components/store-refinements/*.tsx` (markup/classes only: `index.tsx`, `refinement-group.tsx`, `current-refinements.tsx`, `sort-select.tsx`, `filter-drawer.tsx`, `price-range.tsx`, `availability-toggle.tsx`, `on-sale-toggle.tsx`, `option-refinements.tsx`), `store-search-box/index.tsx`, `view-toggle/index.tsx`, `store-hits/index.tsx`, `store-hits/pagination.tsx`, and their existing tests only where markup assertions force it

**Interfaces:**
- No prop, hook, URL-state or test-id changes. Visual contract: page heading `h1` in `font-serif font-light`; result count and controls in one hairline-bordered toolbar row (`border-y border-line`) that is `sticky` below the 72 px header on phones (the existing filter bar offset from stage 2 is `top-[72px]`; keep it), sort select, view toggle and search box as dark editorial controls (`bg-paper`, `border-line-strong`, `rounded-soft`, visible focus ring); refinement groups with small uppercase gold-deep headings, hairline separators and 44 px option rows; chips as bordered pills with an accessible remove button; pagination as bordered square buttons with a clear current page (`aria-current="page"`); the empty state ("no results") as a centred serif message with a "Clear filters" action that still resets the refinements.

- [ ] **Step 1: Write failing tests** for the pieces whose behaviour or semantics the restyle touches: the toolbar landmarks (results count `aria-live="polite"` kept), pagination current page `aria-current="page"`, the empty state shows the message and a working clear-filters button (mock InstantSearch the way the existing tests do), chips expose a labelled remove button, view toggle `aria-pressed`/radio semantics unchanged. Keep every existing test passing; update markup assertions only where classes/structure force it.
- [ ] **Step 2: Run, expect FAIL** where new assertions were added.
- [ ] **Step 3: Implement** the restyle. No change to InstantSearch config, routing, `Configure`, `PRODUCT_LIMIT`, state mapping, locked filters or analytics.
- [ ] **Step 4: Run `npx vitest run src/modules/store src/modules/fragrance src/modules/search`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): dark editorial listing toolbar, filters, pagination and empty state`.

---

### Task 4: Docs, build, live verification

**Files:**
- Modify: `docs/storefront/DESIGN_SYSTEM.md` (Product card and Listing section: brand line, revealed action rule, quick view behaviour, toolbar), `docs/storefront/IMPLEMENTATION_PLAN.md` (Theme row: stage 4 done)

- [ ] **Step 1: Full gates**: `npx tsc --noEmit`, `npx next lint`, `npx vitest run` (all pass).
- [ ] **Step 2: Build and run** from the sibling copy per Global Constraints, restart `:8000` (`npx next start -p 8000`, clear `.next/cache/fetch-cache` first).
- [ ] **Step 3: Live checks** with Playwright against `:8000` in dark and light at 320, 390, 768 and 1280 px: `/store` renders cards with image, brand line when the product has one, serif title, price; the action reveals on hover and on keyboard focus at 1280 and is always visible at 390; quick view opens from the card, loads, shows variants/prices, Add to cart adds (header and bottom-bar badges update without a manual reload; if the badge does not update report it with numbers), Escape closes and focus returns to the card button; the failure path (block the action request or use a bad handle) shows the error and the details link; heart, badges and quick-view button do not overlap at 320; a long-title product, a no-image product and a sold-out product if the catalogue has them (else a temporary local data fixture or a mocked response, reverted before commit); sort, filters, chips, view toggle, search box and pagination work and look right; empty state ("no results") via a nonsense query and Clear filters; results area does not jump when hits load (measure the reserved height vs the loaded height; update `ReserveResultsSpace` constants if they differ); no horizontal overflow; screenshots at 390 and 1280 in both modes viewed and visual problems fixed.
- [ ] **Step 4: Accessibility audit** (`AUDIT_MODE=dark` and `light`; the audited pages include `/store`): zero violations. Add a quick-view dialog check (open it, run axe on the page with the dialog open) to the live script and fix what it finds.
- [ ] **Step 5: Docs and commit** `docs(storefront): catalog cards and quick view stage 4` plus any fixes as their own commits.

---

## Self-review

- Spec coverage (stage 4): product card with image, brand, title, price, sale price, wishlist heart, quick view (T1, T2); size line is left out because the catalog hit has no size data (ruled in Global Constraints; sizes appear inside quick view); listing toolbar and filters in the dark style (T3); quick-view panel (T2).
- Types: `ProductCardViewProps.brand` (T1) is consumed by `CatalogCard` (T1) and may be used by the home rails later; `getQuickViewProduct` and `QuickView` props (T2) are used only by `CatalogCard` (T2); T3 changes classes only.
- Proportion: tasks specify signatures, test assertions and values; bodies are left to the implementer.
