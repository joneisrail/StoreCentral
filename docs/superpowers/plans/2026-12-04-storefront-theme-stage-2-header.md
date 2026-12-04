# Storefront Theme Stage 2: Header and Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the plain header with the ai-fragrance look: a 72 px header with the wordmark, a primary nav whose Shop item opens a mega menu built from the real categories and brands, icon buttons (search, account, wishlist, cart with count, colour mode), a restyled mobile drawer, and a mobile bottom bar.

**Architecture:** A pure helper turns the Medusa category list into a nav model (shop categories, brands grouped by first letter, fixed links). The server `Nav` fetches categories with the existing cached `listCategories`, builds the model, and passes it to a client `MegaMenu` (disclosure pattern) and to the existing `SideMenu` drawer. A new client `BottomBar` sits fixed at the bottom below the `small` breakpoint. Everything uses the stage 1 tokens; no data fetching, route, cart or search behaviour changes.

**Tech Stack:** Next 15.5, React 19, Tailwind 3 (`--sc-*` tokens from stage 1), `@medusajs/icons`, Vitest (jsdom via `// @vitest-environment jsdom` and `src/test/render.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` (stage 2 of 6).

## Global Constraints

- No change to data fetching, routes, cart, checkout, search, auth. The existing Vitest suite stays green; `npx tsc --noEmit`, `next lint` and a production build from the sibling copy (`C:\Users\jonei\sc-build\storefront`, `robocopy /MIR /XD node_modules .next StoreCentral .audit /XF package.json tsconfig.tsbuildinfo`, `unset NODE_ENV`) must pass.
- Only tokens and Tailwind names from stage 1 (`ivory`, `paper`, `charcoal`, `warm-grey`, `line`, `line-strong`, `gold`, `gold-deep`, `error`, `on-gold`); no hard-coded colours (`no-hardcoded-colors.test.ts` enforces it).
- Header height 72 px (`h-[72px]`). Tap targets 44 px. Contrast and focus rings as stage 1. Motion respects `prefers-reduced-motion` (`motion-safe:` / `motion-reduce:`), transform and opacity only.
- Existing test ids stay: `nav-store-link`, `nav-account-link`, `nav-cart-link`, `nav-search-button`, `nav-search-field`, `nav-menu-button`, `nav-menu-popup`, `close-menu-button`, `side-menu-backdrop`, `mode-toggle`, and the audit scripts' selectors (`scripts/audit/*.mjs` use `nav-cart-link`, `register-button`, `logout-button`).
- Real data only: nothing hard-coded that Medusa should supply. Brand and category links go to `/categories/<handle>`. A menu with no categories does not render; the nav still works with plain links.
- The owner's design lists Men, Women, Unisex and Offers. The catalogue has no gender categories and no collections, and the gender filter has no data until the owner tags products, so those items are left out for now. Adding one later is one entry in the fixed-link list in `nav-model.ts`.
- Windows, CRLF working copies; write LF, let git normalise.

## Review Focus

- Categories fetch fails or returns only the `brands` category: the header still renders, Shop is a plain link to `/store`, no empty panel.
- 200+ brands: the mega menu shows a capped, alphabetical set with a "All brands" link; it never renders hundreds of links.
- Keyboard: Tab reaches the Shop trigger, Enter/Space opens the panel, Escape closes it and returns focus to the trigger, Tab out closes it; hover opens it on pointer devices only; the panel is not left open when focus moves elsewhere.
- Mobile bottom bar must not cover the footer, the cookie/toast areas or the checkout buttons: the page gets bottom padding equal to the bar height below `small`, and the bar is hidden on checkout where the sticky summary already exists (confirm what checkout renders and rule on it).
- Guest with no wishlist and no cart: counts show nothing (no "0" badge), links still reach `/account/wishlist` and `/cart`.

---

### Task 1: Nav model (`src/lib/util/nav-model.ts`)

**Files:**
- Create: `apps/storefront/src/lib/util/nav-model.ts`
- Test: `apps/storefront/src/lib/util/nav-model.test.ts`

**Interfaces:**
- Consumes: `BRANDS_CATEGORY_HANDLE`, `footerCategories` from `@lib/util/footer-categories`; `HttpTypes.StoreProductCategory`.
- Produces:
  - `export type NavLink = { label: string; href: string }`
  - `export type BrandGroup = { letter: string; brands: NavLink[] }`
  - `export type NavModel = { primary: NavLink[]; shopCategories: Array<NavLink & { children: NavLink[] }>; brandGroups: BrandGroup[]; brandsHref: string }`
  - `export const MAX_MENU_BRANDS = 36`
  - `export function buildNavModel(categories: HttpTypes.StoreProductCategory[] | null | undefined): NavModel`

- [ ] **Step 1: Write the failing tests** in `nav-model.test.ts`:
  - `primary` is exactly Shop `/store`, Fragrance `/fragrance`, New Arrivals (`/store?` plus the routing param that sorts newest first; see Step 3) in that order, for `null`, `[]`, and a full list alike.
  - `shopCategories` holds the top-level non-brands categories (name, `/categories/<handle>`) with their direct children, at most 6 categories (reuse `footerCategories`), children capped at 8 each.
  - `brandGroups` come from the children of the `brands` category: sorted case-insensitively by name, grouped by uppercase first letter (non-letters under `#`), at most `MAX_MENU_BRANDS` brands in total after sorting, groups with no brands omitted.
  - `brandsHref` is `/categories/brands` when the brands category exists, else `/store`.
  - Categories with an empty or missing `handle` or `name` are skipped; `null` and `undefined` input give empty `shopCategories` and `brandGroups`.
- [ ] **Step 2: Run it and see it fail** (`npx vitest run src/lib/util/nav-model.test.ts`; expect "buildNavModel is not a function" or import error).
- [ ] **Step 3: Implement `buildNavModel`.** New Arrivals href: use how the store sort control writes the URL (read `src/modules/store/components/refinement-list` / `store-hits` routing and `getSortOptions` in `store-refinements/attributes.ts`; the option value is `product/sort/created_at:desc`). Build the href with `URLSearchParams` and assert it in the test with the exact string you find; confirm it by opening `/store` in the running app and sorting by "Latest Arrivals".
- [ ] **Step 4: Run tests, expect PASS; `npx tsc --noEmit`.**
- [ ] **Step 5: Commit** `feat(storefront): nav model from real categories and brands`.

---

### Task 2: Mega menu component (`src/modules/layout/components/mega-menu/index.tsx`)

**Files:**
- Create: `apps/storefront/src/modules/layout/components/mega-menu/index.tsx`
- Test: `apps/storefront/src/modules/layout/components/mega-menu/mega-menu.test.tsx`

**Interfaces:**
- Consumes: `NavModel` from Task 1; `LocalizedClientLink` from `@modules/common/components/localized-client-link`.
- Produces: `export default function MegaMenu({ model }: { model: NavModel })` (client component). Renders `<nav aria-label="Primary">` with the `model.primary` links; the Shop entry is a button (`data-testid="mega-menu-trigger"`, `aria-expanded`, `aria-controls`) plus a link to `/store` inside the panel ("Shop all") when `shopCategories` or `brandGroups` is non-empty, and a plain link otherwise. Panel `data-testid="mega-menu-panel"`: shop categories column(s) with children, brand groups, "All brands" link to `model.brandsHref`.

- [ ] **Step 1: Write failing tests** (jsdom, `render` from `src/test/render.tsx`, `fireEvent`/`userEvent` as the existing tests use):
  - Empty `shopCategories` and `brandGroups`: no `mega-menu-trigger`, Shop renders as a link to `/store`.
  - With data: panel is closed initially (`aria-expanded="false"`, panel not in the document); click or Enter opens it, `aria-expanded="true"`, lists category and brand links with the exact hrefs from the model.
  - Escape closes it and focus returns to the trigger; pressing Tab so focus leaves the nav closes it; clicking a link closes it.
  - Pointer hover (`mouseenter` on the nav item) opens it, `mouseleave` closes it; hover never traps keyboard focus.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.** Disclosure pattern (button + `aria-expanded`, not `role="menu"`). Panel is absolutely positioned under the 72 px header, full container width, `bg-paper border-b border-line`, links `min-h-[44px]`, brand letters as small gold-deep headings in `font-serif`; fade/translate 4 px using `motion-safe:` only. Close on outside `pointerdown`, `Escape`, and `focusout` leaving the nav.
- [ ] **Step 4: Run tests PASS, tsc, lint.**
- [ ] **Step 5: Commit** `feat(storefront): mega menu built from the nav model`.

---

### Task 3: Header (`templates/nav/index.tsx`) and icon controls

**Files:**
- Modify: `apps/storefront/src/modules/layout/templates/nav/index.tsx`, `apps/storefront/src/modules/layout/templates/nav/nav.test.tsx`, `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx` (trigger only), `apps/storefront/src/modules/layout/components/search/index.tsx` (trigger sizing only)
- Create: `apps/storefront/src/modules/layout/components/nav-icons/index.tsx` (account and wishlist icon links), test beside it

**Interfaces:**
- Consumes: `buildNavModel` (Task 1), `MegaMenu` (Task 2), `listCategories` from `@lib/data/categories` (wrap in `.catch(() => null)` like `getRegion` in the current Nav), the wishlist context from `@modules/wishlist/components/wishlist-provider` (read it to find the exported hook and its count; if no count is exposed, show no badge and rule that in the ledger).
- Produces: header at `h-[72px]`; left: menu button (below `small`) / wordmark; centre or left on desktop: `MegaMenu`; right: search, mode toggle, wishlist link (`data-testid="nav-wishlist-link"`, `aria-label="Wishlist"`, href `/account/wishlist`), account link (`nav-account-link`, icon with `aria-label="Account"`), cart (`nav-cart-link` stays, label "Cart" with the count as a visible badge only when above 0, accessible name still includes the count, e.g. "Cart, 2 items").

- [ ] **Step 1: Update `nav.test.tsx` first.** Keep the existing assertions that still apply (store link 44 px, mode toggle present, Suspense fallback cart link 44 px and `whitespace-nowrap`). Add: header has `h-[72px]`; with mocked `listCategories` returning a brands-only list the markup contains the primary nav links; with `listCategories` rejecting the header still renders and Shop is a plain link; wishlist and account links render with `aria-label`s. Run, expect the new ones to FAIL.
- [ ] **Step 2: Implement the header.** Fetch categories inside the existing `Promise.all`. Wordmark uses `font-serif`, larger tracking, text from `getStoreName()`. Account and wishlist become 44×44 icon links on `small` and up (use `@medusajs/icons` `User` and `Heart` if present, otherwise inline SVG with `aria-hidden`). Keep the Suspense cart fallback and update its text to the new label style without changing `data-testid`.
- [ ] **Step 3: Cart count style.** In `cart-dropdown/index.tsx` change only the trigger markup: `Cart` plus a count badge (hidden at 0); the dropdown contents and the logic that closes/opens it stay as they are (existing cart-dropdown tests must pass untouched; if one asserts the literal text `Cart (N)`, update it to the new accessible name and say so in the report).
- [ ] **Step 4: Run** the nav, cart-dropdown, search and layout tests, then `tsc` and `next lint`; expect all PASS.
- [ ] **Step 5: Commit** `feat(storefront): 72px header with mega menu, wishlist and account icons`.

---

### Task 4: Mobile drawer restyle (`components/side-menu/index.tsx`)

**Files:**
- Modify: `apps/storefront/src/modules/layout/components/side-menu/index.tsx`, `side-menu.test.tsx`
- Modify: `apps/storefront/src/modules/layout/templates/nav/index.tsx` (pass the model to `SideMenu`)

**Interfaces:**
- Consumes: `NavModel`.
- Produces: `SideMenu` gains a required `model: NavModel` prop. Drawer content: primary links from `model.primary` (serif, large), a "Shop" disclosure that expands the shop categories and a link to `model.brandsHref` ("Brands"), then Account, Wishlist, Cart links; the mode toggle and language select stay at the bottom. The `Home` link stays first. Existing test ids (`nav-menu-button`, `nav-menu-popup`, `close-menu-button`, `side-menu-backdrop`, `home-link`, `store-link`, `fragrance-link`, `account-link`, `cart-link`) stay.

- [ ] **Step 1: Update `side-menu.test.tsx` first**: the drawer lists the model's primary links; the Shop disclosure toggles `aria-expanded` and shows category links with the model's hrefs; an empty model shows only the fixed links; the existing assertions (open/close, focus handling) still hold. Run, see the new ones FAIL.
- [ ] **Step 2: Implement.** The trigger button shows a menu icon with `aria-label="Menu"` below `small` (44×44), not the word "Menu". Disclosure items 44 px tall. No new dependency.
- [ ] **Step 3: Run side-menu, nav and drawer tests, `tsc`, lint: PASS.**
- [ ] **Step 4: Commit** `feat(storefront): restyle mobile drawer with shop disclosure`.

---

### Task 5: Mobile bottom bar (`components/bottom-bar/index.tsx`)

**Files:**
- Create: `apps/storefront/src/modules/layout/components/bottom-bar/index.tsx`, `bottom-bar.test.tsx`
- Modify: `apps/storefront/src/app/[countryCode]/(main)/layout.tsx` (render the bar; add bottom padding below `small`)

**Interfaces:**
- Consumes: the search opener (read `components/search/index.tsx`: it owns `isOpen`; add an optional way to open it from the bar, for example listening for a `sc:open-search` window event that the Search component also handles, or lifting the opener into a tiny context; choose the smaller change and record it), `LocalizedClientLink`, wishlist and cart counts as in Task 3.
- Produces: `export default function BottomBar()` (client). Fixed `inset-x-0 bottom-0 z-40`, `bg-paper border-t border-line`, hidden at `small` and up, five 44 px+ items: Home, Shop (`/store`), Search (button opening the overlay), Wishlist, Cart; each has an icon, a visible label and `aria-current="page"` on the active route. Container `<nav aria-label="Mobile">`, `data-testid="bottom-bar"`; respects `env(safe-area-inset-bottom)`.

- [ ] **Step 1: Write failing tests**: renders five items with hrefs (`/`, `/store`, `/account/wishlist`, `/cart`) and a Search button; the active item gets `aria-current="page"` (mock `usePathname`); the Search button opens the overlay (dispatches the opener); the container has the `small:hidden` class; no count badge at zero.
- [ ] **Step 2: Implement**, add `pb-[calc(4rem+env(safe-area-inset-bottom))] small:pb-0` (or equivalent) to the wrapper in `layout.tsx` so the footer stays reachable. Rule on checkout: read `src/app/[countryCode]/(checkout)`; if checkout uses its own layout the bar never renders there, otherwise hide it on `/checkout`.
- [ ] **Step 3: Run** the new tests, the layout/search tests, `tsc`, lint: PASS.
- [ ] **Step 4: Commit** `feat(storefront): mobile bottom bar`.

---

### Task 6: Announcement bar and search overlay finish, docs, live verification

**Files:**
- Modify: `apps/storefront/src/modules/home/components/announcement-bar/index.tsx` (typography only: small, uppercase, wide tracking, `text-gold-deep`; keep the dismiss button and test ids), `apps/storefront/src/modules/layout/components/search/overlay.tsx` and `drawer.tsx` (font and spacing only: serif heading, `rounded-soft` inputs, hairline `border-line`)
- Modify: `docs/storefront/DESIGN_SYSTEM.md` (header and navigation section), `docs/storefront/IMPLEMENTATION_PLAN.md` (Theme row: stage 2 done)

- [ ] **Step 1: Restyle** the two components without touching behaviour; their tests (`announcement-bar.test.tsx`, `search-overlay*.test.tsx`) pass unchanged.
- [ ] **Step 2: Full gates** in the worktree: `npx tsc --noEmit`, `npx next lint`, `npx vitest run` (all pass), then the production build from the sibling copy and restart `:8000` (`npx next start -p 8000`).
- [ ] **Step 3: Live checks** with Playwright against `:8000` in both modes at 320, 390, 768, 1280 px: mega menu opens by click and keyboard and closes on Escape; drawer and bottom bar work at 390; the footer is reachable above the bottom bar; screenshots of home, store and product at 390 and 1280 viewed by you. Run the a11y audit (`AUDIT_MODE=dark` and `light`) on home, store, search, product and sign-in: zero violations. Fix anything found.
- [ ] **Step 4: Update the two docs** and commit `docs(storefront): header and navigation stage 2` plus any fixes as their own commits.

---

## Self-review

- Spec coverage (stage 2): wordmark (T3), nav with Shop mega menu (T1, T2), Brands (T1 brand groups and link), icons search/account/wishlist/cart count (T3), mobile drawer (T4), mobile bottom bar (T5), announcement bar and search overlay restyle (T6). Men, Women, Unisex and Offers are left out on purpose (Global Constraints): no data exists for them.
- Types: `NavModel`, `NavLink`, `BrandGroup` are defined in Task 1 and used unchanged in Tasks 2, 3 and 4. `SideMenu` gets the new `model` prop in Task 4 and Task 3 passes it; Task 3's header will not type-check until Task 4 lands the prop, so Task 3 adds the prop to `SideMenu` as an optional field with the old fixed links as the fallback, and Task 4 makes it required.
- Proportion: tasks specify signatures, test assertions and values; bodies are left to the implementer.
