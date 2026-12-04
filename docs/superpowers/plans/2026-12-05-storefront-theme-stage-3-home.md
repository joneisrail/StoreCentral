# Storefront Theme Stage 3: Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the home page the ai-fragrance editorial look: a taller hero with gold eyebrow and two buttons, a brand ribbon under it, product rails with serif section headers (horizontal snap scroll on phones), a "shop by brand" block, an owner-supplied statement, a shop-by-fragrance-family block, and restyled newsletter, promo and editorial blocks. Every section still hides itself when it has nothing real to show.

**Architecture:** The home page already assembles data-driven sections in `src/modules/home/templates/home-sections.tsx` from `src/lib/data/homepage.ts` (brand tiles, shop tiles, collection and newest products) and static content from `src/lib/content/homepage.ts`. Stage 3 adds two shared primitives (`SectionHeader`, `ProductRail`), restyles each section component, adds three small sections (`BrandRibbon`, `Statement`, `FamilySection`) that read data already available, and reorders `HomeSections`. No data fetching, route, cart or search behaviour changes.

**Tech Stack:** Next 15.5, React 19, Tailwind 3 with the stage 1 tokens, `next/image`, Vitest (jsdom via `// @vitest-environment jsdom` and `src/test/render.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` (stage 3 of 6).

## Global Constraints

- No change to data fetching, routes, cart, checkout, search, auth. The existing Vitest suite stays green; `npx tsc --noEmit`, `next lint` and a production build from the sibling copy (`C:\Users\jonei\sc-build\storefront`, `robocopy /MIR /XD node_modules .next StoreCentral .audit /XF package.json tsconfig.tsbuildinfo`, `unset NODE_ENV`) must pass.
- Only stage 1 Tailwind token names (`ivory`, `paper`, `charcoal`, `warm-grey`, `line`, `line-strong`, `gold`, `gold-deep`, `error`, `on-gold`, `on-photo`); no hard-coded colours (`no-hardcoded-colors.test.ts`). Fonts: `font-serif` (Cormorant Garamond 300/400 + italic) for display, `font-sans` (Jost) for UI.
- Real data only. A section renders nothing when its data is empty (no placeholder products, brands, reviews, Instagram posts, gender tiles). The spec's "reviews", "Instagram" and "brand rain" blocks stay out: the brand ribbon carries the brand-names idea, and reviews need real content.
- Gender tiles (Men, Women, Unisex) stay out: the catalogue has no gender data and no gender categories or collections. Best sellers by orders is a backend feature that does not exist; the "Best sellers" and "Trending" rails keep reading the collections `best-sellers` and `trending`, which hide while those collections are absent.
- Motion: reveal and any marquee use transform and opacity only, are off under `prefers-reduced-motion` (`motion-safe:` / `motion-reduce:`), and must not cause horizontal page overflow. A marquee must pause on hover and focus, and its duplicated list is `aria-hidden`.
- Tap targets 44 px; axe zero violations on the audited pages at 5 widths in both modes; no horizontal overflow at 320 px.
- Performance does not get worse: the hero image (when set) keeps `priority`; rails use `next/image` through the existing `ProductCardView`/`SafeImage`; no new dependency.
- Windows, CRLF working copies; write LF, let git normalise.

## Review Focus

- Empty everything: no brands, no collections, no families, no statement, no hero image, no products. The page must still render a hero and the newsletter block, with no empty headings, empty rails or stray borders.
- A very long brand name or product title at 320 px must not overflow or overlap (wrap or truncate with an ellipsis, never clip mid-glyph).
- The brand ribbon with 1 brand, 3 brands and 12 brands (the cap): no flicker or blank gap at the loop point; with reduced motion it is a static, scrollable or wrapped list; keyboard focus on a ribbon link pauses it and the link is fully visible.
- Horizontal snap rail on phones: reachable by keyboard (focusable links, no scroll trap), and the page itself does not scroll sideways.
- Dark and light mode both: hero overlay text over a photo keeps contrast (`on-photo` token); gold text is the text-safe `gold-deep`.

---

### Task 1: Section header and product rail primitives

**Files:**
- Create: `apps/storefront/src/modules/home/components/section-header/index.tsx`, `section-header.test.tsx`
- Create: `apps/storefront/src/modules/home/components/product-rail/index.tsx`, `product-rail.test.tsx`
- Modify: `apps/storefront/src/modules/home/components/product-section/index.tsx`, `product-section.test.tsx`

**Interfaces:**
- Produces:
  - `export default function SectionHeader(props: { title: string; eyebrow?: string; href?: string; linkLabel?: string; as?: "h2" | "h3" }): JSX.Element` (server component). Renders an optional uppercase `text-gold-deep` eyebrow, the title in `font-serif` (light weight, large, `break-words`), a short gold hairline under it, and, when `href` is set, a "View all" link (`linkLabel` default "View all", 44 px tap target, `LocalizedClientLink`).
  - `export default function ProductRail({ children }: { children: ReactNode }): JSX.Element`: a `<ul>` that is a horizontal snap scroller below the `small` breakpoint (`flex overflow-x-auto snap-x snap-mandatory gap-4`, items `snap-start` with a fixed basis around 70 % width, no visible scrollbar but scrollable and keyboard reachable via the focusable card links, `tabIndex` not set) and a 4-column grid from `lg` up (2 columns between). Children are `<li>` elements.
  - `ProductSection` keeps its props (`title`, `viewAllHref`, `products`) and returns `null` for an empty list; it now uses `SectionHeader` and `ProductRail` and keeps `Reveal`.

- [ ] **Step 1: Write failing tests.** `section-header.test.tsx`: renders the title as the given heading level (default h2), the eyebrow only when provided, the link only when `href` is set, with text "View all" and the supplied `linkLabel`; hairline element present. `product-rail.test.tsx`: renders children inside a `ul`; below-`small` classes include `overflow-x-auto` and `snap-x`; `lg` grid class present. `product-section.test.tsx`: update the existing assertions; empty list renders nothing (container empty); a product list renders a header, a rail and one `li` per product.
- [ ] **Step 2: Run them, expect FAIL** (`npx vitest run src/modules/home/components`).
- [ ] **Step 3: Implement** both components and rewire `ProductSection`. Section vertical rhythm `py-12 small:py-24`; the section keeps `content-container`.
- [ ] **Step 4: Run tests, `npx tsc --noEmit`, `npx next lint --dir src/modules/home`, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): section header and product rail for the home page`.

---

### Task 2: Hero restyle and brand ribbon

**Files:**
- Modify: `apps/storefront/src/modules/home/components/hero/index.tsx`, `hero-frame.tsx`, `hero.test.tsx`
- Modify: `apps/storefront/src/lib/content/homepage.ts` (hero type: optional `secondaryCta?: { label: string; href: string }`), `homepage.test.ts`
- Create: `apps/storefront/src/modules/home/components/brand-ribbon/index.tsx`, `brand-ribbon.test.tsx`
- Modify: `apps/storefront/tailwind.config.js` (a `marquee` keyframe, transform only)

**Interfaces:**
- Consumes: `TileCategory` and `listBrandTiles` from `@lib/data/homepage`.
- Produces:
  - `Hero` keeps `({ content: HeroContent })`: taller (`min-h-[70vh]` on desktop, 480 px minimum on phones), eyebrow in gold-deep uppercase with wide tracking, headline in `font-serif` light and large (`text-5xl small:text-7xl`), optional subheadline, primary solid button and optional ghost secondary button (`secondaryCta`). With a photo, keep the existing overlay, `data-tone="light"` and the `on-photo` palette; without a photo keep the gradient. `data-testid="home-hero"` and the `priority` image stay.
  - `export default function BrandRibbon({ brands }: { brands: TileCategory[] }): JSX.Element | null`: a single-line ribbon of brand names (links to `/categories/<handle>`) separated by a small gold glyph, hairline borders top and bottom (`border-line`), `font-serif` italic, returns `null` for an empty list. With 3 or more brands and motion allowed the list is duplicated once in an `aria-hidden` copy (links `tabIndex={-1}`) and animated with the `marquee` keyframe (`motion-safe:animate-[marquee_40s_linear_infinite]`, pauses on `hover` and `focus-within` via `animation-play-state`); under reduced motion or with fewer than 3 brands it is a static wrapped, centred list.

- [ ] **Step 1: Write failing tests.** Hero: eyebrow, headline as `h1`, primary CTA href, secondary CTA only when configured, `data-tone` light with an image and dark without (existing tests keep passing). BrandRibbon: empty list renders nothing; 1 brand renders one link and no duplicate copy; 5 brands render 5 visible links plus an `aria-hidden` copy whose links have `tabIndex=-1`; every visible link has the exact `/categories/<handle>` href; the animated element carries `motion-safe:` and not a bare `animate-` class.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** both, and the `marquee` keyframe (`translateX(0)` to `translateX(-50%)`).
- [ ] **Step 4: Run tests, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): editorial hero and brand ribbon`.

---

### Task 3: Statement, family section and brand and category tile restyle

**Files:**
- Create: `apps/storefront/src/modules/home/components/statement/index.tsx`, `statement.test.tsx`
- Create: `apps/storefront/src/modules/home/components/family-section/index.tsx`, `family-section.test.tsx`
- Modify: `apps/storefront/src/lib/content/homepage.ts` (`statement: { text: string; attribution?: string } | null`, default `null`), `homepage.test.ts`
- Modify: `apps/storefront/src/modules/home/components/brand-strip/index.tsx`, `category-grid/index.tsx`, `category-grid/tile.tsx`, `tile.test.tsx`, `tile-sections.test.tsx`

**Interfaces:**
- Consumes: `fetchFamilyCounts()` and `FamilyCounts` from `@lib/data/fragrance-counts`; `FRAGRANCE_FAMILIES` from `@lib/fragrance-families`; the existing family tile at `src/modules/fragrance/components/family-tile` (read it first; reuse it if its props fit, with its existing href to the family page).
- Produces:
  - `Statement({ statement }: { statement: { text: string; attribution?: string } | null })`: a centred `font-serif` italic large quote block between hairlines; returns `null` for `null` or blank text; text is rendered as text only.
  - `FamilySection({ counts }: { counts: FamilyCounts })`: a `SectionHeader` ("Shop by fragrance family") and a grid of family tiles for families that have at least one product, ordered as `FRAGRANCE_FAMILIES`; returns `null` when `counts.ok` is false or no family has products.
  - `BrandStrip`, `CategoryGrid` and `Tile` use `SectionHeader`; tiles get the dark editorial treatment (hairline border, `bg-paper`, serif name, image zoom 1.03 on hover under `motion-safe:` only), same links and props as now.

- [ ] **Step 1: Write failing tests**: `Statement` null and blank render nothing, text and attribution render, no HTML injection (a `<b>` in the text is escaped); `FamilySection` renders nothing for `{ok:false}`, for `{ok:true, counts:{}}`, renders one tile per family with a count and keeps vocabulary order; updated brand/category tests keep their link assertions (`/categories/<handle>`).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 5: Commit** `feat(storefront): statement, family section and restyled tiles`.

---

### Task 4: Reorder HomeSections and restyle newsletter, promos, editorial

**Files:**
- Modify: `apps/storefront/src/modules/home/templates/home-sections.tsx`, `home-sections.test.tsx`, `home-skeleton.tsx`
- Modify: `apps/storefront/src/modules/home/components/newsletter/index.tsx`, `promo-banners/index.tsx`, `promo-banners.test.tsx`, `editorial/index.tsx`, `editorial.test.tsx`, `static-sections.test.tsx`
- Modify: `apps/storefront/src/app/[countryCode]/(main)/page.tsx` only if the hero or ribbon placement needs it

**Interfaces:**
- Consumes: `BrandRibbon` (Task 2), `Statement`, `FamilySection` (Task 3), `fetchFamilyCounts`, `listBrandTiles`.
- Produces: `HomeSections` order after the hero: brand ribbon, product sections (collection rails first, in `PRODUCT_SECTIONS` order, "New arrivals" at its listed position), shop-by-brand block, statement, shop tiles (categories), family section, promos, editorial, newsletter. Each async section sits in its own `Suspense` with a skeleton that matches its final height, and a failure of one lookup leaves the others rendering. The brand ribbon and the brand block share one `listBrandTiles()` call (call it once in `HomeSections` or via React `cache`, not twice per request). Newsletter, promo banners and editorial blocks get the dark editorial treatment (serif headings, hairline borders, gold links) with unchanged props and behaviour.

- [ ] **Step 1: Update tests first**: `home-sections.test.tsx` asserts the order with all data present (ribbon, product rail, brands, statement, categories, families, newsletter), that every section disappears for empty data while the newsletter stays, and that `listBrandTiles` is called once. Run, expect FAIL.
- [ ] **Step 2: Implement** the reorder, the shared brand fetch, skeleton updates and the three restyles.
- [ ] **Step 3: Run the whole `src/modules/home` and `src/lib` suites, tsc, lint, `npx vitest run src/styles`: PASS.**
- [ ] **Step 4: Commit** `feat(storefront): home section order and restyled newsletter, promos and editorial`.

---

### Task 5: Docs, build, live verification

**Files:**
- Modify: `docs/storefront/DESIGN_SYSTEM.md` (Home page section: order, rules for empty sections, content keys `statement`, `hero.secondaryCta`), `docs/storefront/IMPLEMENTATION_PLAN.md` (Theme row: stage 3 done)

- [ ] **Step 1: Full gates**: `npx tsc --noEmit`, `npx next lint`, `npx vitest run` (all pass).
- [ ] **Step 2: Build and run** from the sibling copy as in the Global Constraints, restart `:8000` (`npx next start -p 8000`, clear `.next/cache/fetch-cache` first).
- [ ] **Step 3: Live checks** with Playwright against `:8000` in dark and light at 320, 390, 768 and 1280 px: the home page renders hero, brand ribbon (animating at 1280, pause on hover, static under `prefers-reduced-motion` emulation), the New arrivals rail (horizontal snap on phones, 4-column grid at 1280), the brand block; no horizontal overflow (`scrollWidth <= innerWidth`); no empty headings; set a temporary hero image, secondary CTA and statement through `homepageContent` locally, screenshot hero over a photo in both modes and check text contrast visually, then revert those temporary edits before committing. View the 390 and 1280 screenshots of the home page in both modes and fix visual problems.
- [ ] **Step 4: Accessibility audit** (`AUDIT_MODE=dark` and `light`, home plus the other audited pages): zero violations. Fix any.
- [ ] **Step 5: Docs and commit** `docs(storefront): home page stage 3` plus any fixes as their own commits.

---

## Self-review

- Spec coverage (stage 3): hero (T2), brand ribbon (T2), Best sellers and Trending rails and New arrivals (T1 rail, T4 order, the sections already exist), brand "rain" (replaced by the ribbon, ruled in Global Constraints), statement (T3), shop by gender (left out, no data), shop by fragrance family (T3), reviews (left out, spec says so), newsletter (T4). Each section hides when empty (Review Focus and tests in T1 to T4).
- Types: `SectionHeader` and `ProductRail` (T1) are used by T3 and T1's `ProductSection`; `BrandRibbon` (T2) and `Statement`, `FamilySection` (T3) are consumed by T4 with the signatures defined there; `TileCategory` and `FamilyCounts` are existing types.
- Proportion: tasks list signatures, test assertions and values; bodies are the implementer's.
