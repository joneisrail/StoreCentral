# Storefront Theme Stage 5: Product Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the product page the ai-fragrance look: a gallery with a large image and a thumbnail strip, an editorial summary column (brand, serif title, price, options, quantity, add to cart), a fragrance-notes block that appears only when the product has notes, an owner-configurable trust strip, and restyled tabs, reviews, related products and recently viewed. Add-to-cart, variant, review and SEO behaviour do not change.

**Architecture:** `ProductTemplate` (`src/modules/products/templates/index.tsx`) already composes `ImageGallery`, `ProductInfo`, `ProductActions` (client), `FragranceProfileSection`, `ProductTabs`, reviews, related and recently viewed. Stage 5 restyles those pieces with stage 1 tokens, turns `ImageGallery` into a small client component with a selected-image state, and adds one new server component, `TrustStrip`, fed by a content file. `OptionSelect` was already themed in stage 4.

**Tech Stack:** Next 15.5, React 19, Tailwind 3 with the stage 1 tokens, `next/image` via `SafeImage`, Vitest (jsdom via `// @vitest-environment jsdom` and `src/test/render.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` (stage 5 of 6).

## Global Constraints

- No change to add-to-cart, variant selection, buy now, URL `v_id` syncing, reviews submission, JSON-LD, metadata or data fetching. The existing Vitest suite stays green; `npx tsc --noEmit`, `next lint` and a production build from the sibling copy (`C:\Users\jonei\sc-build\storefront`, `robocopy /MIR /XD node_modules .next StoreCentral .audit /XF package.json tsconfig.tsbuildinfo`, `unset NODE_ENV`) must pass.
- Stage 1 Tailwind token names only (`ivory`, `paper`, `charcoal`, `warm-grey`, `line`, `line-strong`, `gold`, `gold-deep`, `error`, `on-gold`, `on-photo`); no hard-coded colours (`no-hardcoded-colors.test.ts`). `font-serif` for display, `font-sans` for UI.
- Tailwind `small` and `lg` are BOTH 1024px: use only `small:` for the desktop breakpoint on any one element; `xsmall` is 512, `md` 768.
- Real data only: the notes block shows only notes the product has (existing `toFragranceProfile`); no invented notes, ratings, stock counts or "authentic" claims. The trust strip renders only items from the content file, which ships empty (the owner supplies the text); it renders nothing when empty.
- Motion only under `motion-safe:`; no layout-shifting animation. 44 px tap targets; axe zero violations on the audited pages (including a product page) at 5 widths in both modes; no horizontal overflow at 320 px.
- The product page already has a fixed mobile action bar (`MobileActions`, `fixed inset-x-0 bottom-0 z-50`) that appears when the main buttons scroll out of view; it covers the global bottom bar (`z-40`) on purpose. Keep that, and make sure the page has bottom padding so neither bar hides content.
- Windows, CRLF working copies; write LF, let git normalise.

## Review Focus

- Product with 0, 1 and many images (no image: a neutral placeholder, not a broken image; 1 image: no thumbnail strip; many: strip scrolls horizontally on phones without page overflow, selected thumbnail is clearly marked and has `aria-current`/`aria-pressed`).
- Gallery keyboard use: thumbnails are buttons in tab order, Enter/Space selects, the large image has meaningful alt text, the first image keeps `priority`; no layout shift when switching images (fixed aspect box).
- Very long title, very long brand, product with no description, no price, sold-out (all variants), single variant (no option selects), many variants/options at 320 px.
- Notes block with only top notes, with only base notes, with none (section absent), with long note names.
- Trust strip empty (nothing rendered, no empty borders), with 1 item and with 4 items at 320 and 1280.
- Reviews: zero reviews, many reviews, signed-out and signed-in form states still look right and work.

---

### Task 1: Gallery with thumbnail strip (`ImageGallery`)

**Files:**
- Modify: `apps/storefront/src/modules/products/components/image-gallery/index.tsx`, `image-gallery.test.tsx`

**Interfaces:**
- Consumes: `images: HttpTypes.StoreProductImage[]`, `title: string` (unchanged props), `SafeImage` from `@modules/common/components/safe-image`.
- Produces: `ImageGallery` becomes a client component (`"use client"`) that keeps a selected index (default 0). One large frame (`relative aspect-[4/5] w-full overflow-hidden rounded-soft border border-line bg-paper`) shows the selected image (`SafeImage`, `priority` only for the first image on first render, `sizes="(min-width: 1024px) 50vw, 100vw"`, `alt` = `"<title> image <n> of <total>"`). With 2 or more images it renders a thumbnail strip below: a horizontally scrolling row (`flex gap-3 overflow-x-auto`, no page overflow, `snap-x`), each thumbnail a `<button type="button">` 64 px square (use `h-16 w-16` with an image `sizes="64px"`), `aria-label="Show image <n> of <total>"`, `aria-current="true"` on the selected one, selected border `border-charcoal`, others `border-line-strong`, gold-deep focus ring. With 0 images a placeholder frame (no `img`) with the same aspect. Existing test ids are kept (grep the current test for them); add `data-testid="gallery-main"` and `data-testid="gallery-thumb"`.

- [ ] **Step 1: Write failing tests.** 0 images: placeholder, no thumbnails, no img; 1 image: main image, no strip; 3 images: 3 thumbnail buttons, the first `aria-current="true"`, clicking the second changes the main image `src`/alt to image 2 and moves `aria-current`; thumbnails are `button` elements with `type="button"` and accessible names; alt text of the main image contains the title and "image 2 of 3" after selecting; image order preserved. Keep existing assertions that still apply.
- [ ] **Step 2: Run, expect FAIL** (`npx vitest run src/modules/products/components/image-gallery`).
- [ ] **Step 3: Implement.** Clamp the selected index if `images` shrinks. Do not render duplicate large images for all entries (only the selected one in the main frame).
- [ ] **Step 4: Run tests, `npx tsc --noEmit`, `npx next lint --dir src/modules/products`, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): product gallery with thumbnail strip`.

---

### Task 2: Summary column restyle (`ProductInfo`, `ProductActions` markup, page layout)

**Files:**
- Modify: `apps/storefront/src/modules/products/templates/product-info/index.tsx`, `product-info.test.tsx`
- Modify: `apps/storefront/src/modules/products/components/product-actions/index.tsx`, `quantity-selector.tsx`, `buy-now-button.tsx`, `mobile-actions.tsx` (classes and markup only), their tests only where markup assertions force it
- Modify: `apps/storefront/src/modules/products/components/product-price/index.tsx` (classes only), `apps/storefront/src/modules/products/templates/index.tsx` (page grid and padding only), `template.test.tsx`

**Interfaces:**
- No prop, hook, state, `v_id` URL sync, event or test-id changes. Visual contract: brand eyebrow (uppercase, `tracking-[0.18em]`, `text-gold-deep` link with hover underline), `h1` in `font-serif font-light text-4xl small:text-5xl leading-[1.05]` (use a plain `<h1>`, not `Heading`, because `Heading` forces `font-semibold`), review summary under the title, price large (`font-serif text-3xl`), sale price in `text-charcoal` with the original struck through in `text-warm-grey`, availability line in `text-sm text-warm-grey`; option selects use the themed `OptionSelect` from stage 4; quantity selector and buttons as dark editorial controls (44 px, `rounded-soft`, primary button solid `bg-charcoal text-ivory` / hover `bg-gold-deep`, secondary bordered); hairline separators (`border-t border-line`) between info, options and description; description in `font-sans text-base text-charcoal` with comfortable line length (`max-w-prose`); the right column sticky on desktop at `small:top-[calc(72px+1.5rem)]`; page wrapper `content-container py-8 small:py-12`; the product page gets bottom padding so `MobileActions` never hides the last content (`pb-24 small:pb-0` or equivalent).

- [ ] **Step 1: Write failing tests** for the semantics the restyle touches: title is an `h1` with `font-light` and not `font-semibold`; brand renders as a link when `brandHref` is set and as text otherwise; the sale price block renders both prices with the original in a `line-through` element; no description renders no description element; the summary and actions keep their test ids; `ProductActions` still renders add-to-cart disabled until a variant is selected (existing tests).
- [ ] **Step 2: Run, expect FAIL** for the new assertions.
- [ ] **Step 3: Implement** the restyle (classes and markup only; do not touch `useEffect`, `router.replace`, `addLineAction`, `isEqual` matching or the intersection observer in `ProductActions`).
- [ ] **Step 4: Run `npx vitest run src/modules/products src/modules/wishlist`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial product summary, price and actions`.

---

### Task 3: Fragrance notes block, trust strip and tabs

**Files:**
- Modify: `apps/storefront/src/modules/products/components/fragrance-profile/index.tsx`, `fragrance-profile.test.tsx`
- Create: `apps/storefront/src/lib/content/product-page.ts`, `product-page.test.ts`
- Create: `apps/storefront/src/modules/products/components/trust-strip/index.tsx`, `trust-strip.test.tsx`
- Modify: `apps/storefront/src/modules/products/components/product-tabs/index.tsx`, `accordion.tsx`, `product-specs/index.tsx`, `product-tabs.test.tsx`, `product-specs.test.tsx` (classes and markup only)
- Modify: `apps/storefront/src/modules/products/templates/index.tsx` (mount `TrustStrip`)

**Interfaces:**
- Produces:
  - `export type TrustItem = { title: string; text?: string }` and `export const productPageContent: { trustItems: TrustItem[] }` (default `trustItems: []`) in `src/lib/content/product-page.ts`; `export const getTrustItems = (items = productPageContent.trustItems): TrustItem[]` returning only items with a non-blank `title`, at most 4.
  - `TrustStrip({ items }: { items: TrustItem[] })` server component: returns `null` for an empty list; otherwise a hairline-bordered row (`border-y border-line py-6`), 1 column on phones, 2 from `xsmall`, up to 4 from `small`, each item a serif title and a small `text-warm-grey` text, no icons or images; renders text as text (escaped).
  - `FragranceProfileSection` keeps its props and its "empty profile renders nothing" rule; notes presented as three columns (Top, Middle, Base) with hairline separators, serif group titles, notes as a `ul`; groups with no notes are omitted; family links keep their `familyHref` hrefs and 44 px targets.
  - `ProductTabs` and `Accordion` get the editorial treatment (hairline separators, serif section titles, a visible chevron or plus that rotates under `motion-safe:`, `aria-expanded` and `aria-controls` kept, 44 px headers); specs table as a definition list or table with `border-line` rows. Behaviour and props unchanged.

- [ ] **Step 1: Write failing tests.** `getTrustItems`: drops blank titles, caps at 4, trims. `TrustStrip`: empty list renders nothing (empty container), 1 and 4 items render that many items, text is escaped (a `<b>` in the text creates no `b` element). `FragranceProfileSection`: only top notes shows one group; none shows nothing; family link href is `familyHref(slug)`. `ProductTabs`: the accordion header toggles `aria-expanded` and the panel is reachable; with no spec rows and no notes the tabs render nothing.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** and mount `<TrustStrip items={getTrustItems()} />` in `ProductTemplate` between the summary grid and the notes/tabs sections (inside `content-container`).
- [ ] **Step 4: Run tests, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): notes block, trust strip and editorial tabs`.

---

### Task 4: Reviews, related products and recently viewed

**Files:**
- Modify: `apps/storefront/src/modules/products/components/reviews/index.tsx`, `review-list.tsx`, `review-form.tsx`, `review-summary.tsx`, `stars.tsx`, `reviews-boundary.tsx` and their tests only where markup assertions force it (classes and markup only; no change to submission, validation, data or states)
- Modify: `apps/storefront/src/modules/products/components/related-products/index.tsx`, `recently-viewed/index.tsx`, `apps/storefront/src/modules/skeletons/templates/skeleton-related-products` (match final heights), their tests

**Interfaces:**
- No prop, data or test-id changes. Visual contract: section headings use `SectionHeader` from `@modules/home/components/section-header` (serif title with the gold hairline); related products and recently viewed render their cards through `ProductRail` + `ProductCardView` (swipe rail below 1024px, 4-column grid from 1024px); reviews: summary row (average and count), list items separated by hairlines, star glyphs in `text-gold-deep` with an accessible text alternative, the form as dark editorial fields (`bg-paper`, `border-line-strong`, `rounded-soft`, 44 px, visible labels, error text in `text-error` with `role="alert"` kept), sign-in-to-review prompt unchanged. Skeletons keep their height equal to the loaded sections within ~0.1 screen.

- [ ] **Step 1: Write failing tests** for semantics the restyle touches: related products with 0 items render nothing (no heading); with items render a rail with one `li` per product and the header; stars expose the rating as text (existing); the review form shows the error message with `role="alert"` on a failed submit (existing behaviour, keep); empty reviews state text still shows.
- [ ] **Step 2: Run, expect FAIL** where assertions are new.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npx vitest run src/modules/products src/modules/skeletons src/modules/home`, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial reviews, related and recently viewed`.

---

### Task 5: Docs, build, live verification

**Files:**
- Modify: `docs/storefront/DESIGN_SYSTEM.md` (Product page section: gallery, summary, notes block, trust strip and its content key, tabs, reviews, related), `docs/storefront/IMPLEMENTATION_PLAN.md` (Theme row: stage 5 done), and the owner guide if one exists for content (see how stage 3 documented `homepage` content keys in `docs/storefront/HOMEPAGE.md`; add a short `PRODUCT_PAGE.md` or a section there for `trustItems`)

- [ ] **Step 1: Full gates**: `npx tsc --noEmit`, `npx next lint`, `npx vitest run` (all pass).
- [ ] **Step 2: Build and run** from the sibling copy per Global Constraints, restart `:8000` (`npx next start -p 8000`, clear `.next/cache/fetch-cache` first).
- [ ] **Step 3: Live checks** with Playwright against `:8000` in dark and light at 320, 390, 768 and 1280 px on a real in-stock product and on a product with several images if the catalogue has one (else a temporary mocked response, reverted): gallery switching by click and keyboard (Tab to thumbnails, Enter), no layout shift (measure main frame height before/after), thumbnail strip scrolls without page overflow; summary: price, options, quantity, add to cart adds and the header and bottom-bar badges update without a reload; the sticky summary at 1280; `MobileActions` bar appears when the main buttons leave the viewport at 390 and does not hide content (scroll to the bottom and confirm the last section is fully visible); notes block present or absent according to the data; the trust strip with a TEMPORARY `trustItems` of 1 and 4 entries (revert before commit) and empty; tabs open and close; reviews list and form states (signed out); related products rail at 390 and grid at 1280; recently viewed; no horizontal overflow; screenshots at 390 and 1280 in both modes viewed with the Read tool and visual problems fixed.
- [ ] **Step 4: Accessibility audit** (`AUDIT_MODE=dark` and `light`; the audited pages include a product page): zero violations; fix any.
- [ ] **Step 5: Docs and commit** `docs(storefront): product page stage 5` plus any fixes as their own commits.

---

## Self-review

- Spec coverage (stage 5): gallery (T1), summary (T2), fragrance notes block shown only when the product has notes (T3, existing rule kept), trust strip with owner-supplied configurable text (T3), related products (T4); reviews and add-to-cart behaviour unchanged (T2, T4 classes only).
- Types: `TrustItem`, `getTrustItems`, `TrustStrip` are defined in T3 and mounted in T3; `SectionHeader`/`ProductRail`/`ProductCardView` are existing (stages 3 and 4) and used in T4.
- Proportion: tasks specify signatures, test assertions and values; bodies are left to the implementer.
