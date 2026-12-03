# Storefront Theme Redesign: the ai-fragrance dark editorial look

Source of the design: the owner's WordPress theme at `C:\Users\jonei\claude work\ai-fragrance\theme\ai-fragrance` (a child of Storefront, files under `assets/src/css`, `parts/`). Owner decision: "the website is not modern look", follow the owner's own ai-fragrance theme (chosen over the perfumeshop.com.bd pastel look). `ai-fragrance.com` does not resolve today, so the design is read from the theme code, not from a live page.

## Goal

Change how the storefront looks and moves, not how it works. The storefront keeps its routes, data, cart, checkout, accounts, search and fragrance finder. The visual language becomes the theme's: near-black pages, ivory text, champagne-gold accents, Cormorant Garamond headings, Jost interface text, generous spacing, slow reveal motion.

## Design tokens (from `tokens.css` and `dark.css`)

Two palettes, both from the theme. Dark is the default; light is the theme's base palette.

| Token | Dark (default) | Light |
|---|---|---|
| Page background (paper) | `#0b0a09` | `#FAF8F4` |
| Raised surface (ivory) | `#16140f` | `#F3EEE6` |
| Text (ink) | `#f4efe6` | `#111111` |
| Muted text | `#aaa397` | `#6b665e` |
| Gold | `#c8a765` | `#A8894F` |
| Champagne | `#d9c9a8` | `#D9C9A8` |
| Sale | `#e07a6f` | `#8B2E2E` |
| Line | `rgba(244,239,230,0.16)` | `rgba(17,17,17,0.14)` |

Shared by both modes:

- Display font Cormorant Garamond (300, 400, 400 italic); UI font Jost (400, 500).
- Motion: ease `cubic-bezier(0.22,0.61,0.36,1)`, UI 200 ms, reveal 700 ms; all of it off under `prefers-reduced-motion`.
- Layout: container max 1440 px, gutter `clamp(1rem,4vw,3rem)`, section spacing `clamp(3.5rem,8vw,8rem)`, header 72 px.

The storefront already maps colours through CSS variables (`--sc-*`) read by Tailwind, and the page carries `data-mode="light"`. The redesign changes the variable values: one set for `data-mode="dark"` and one for `data-mode="light"`. Component code keeps using the same Tailwind names, so most screens re-colour without edits.

## What changes, in order of delivery

Each stage ships on its own and leaves the site working.

1. **Foundation.** Dark and light tokens, the mode switch (below), the two fonts self-hosted (the theme ships the woff2 files), base typography, buttons, inputs, focus rings, reveal-on-scroll helper (CSS plus a tiny client component). Checked against contrast: text on paper and gold on paper at 4.5:1 or better for text, 3:1 for large text and controls.
2. **Header and navigation.** Wordmark, nav (Shop with a mega menu, Brands, Men, Women, Unisex, New Arrivals, Offers), icons (search, account, wishlist, cart with count), mobile drawer, mobile bottom bar, announcement bar, search overlay restyle. The mega menu is built from the categories and brands the storefront already reads from Medusa; nothing is hard-coded.
3. **Home.** Sections in the theme's order: hero, brand ribbon, Best sellers rail, brand "rain", statement, New arrivals, shop by gender, Trending rail, shop by fragrance family, reviews, newsletter. Each section hides itself when it has nothing to show. Product rows come from Medusa (collections, newest, best sellers by orders) as today; Instagram and "rain" are decorative and take real brand names only.
4. **Catalog and cards.** Product card (image, brand, title, price, sale price, size line, wishlist heart, quick view), listing toolbar and filters in the dark style, a quick-view panel.
5. **Product page.** Gallery, summary, fragrance notes block (shown only when the product has notes), trust strip, related products. Reviews and add-to-cart behaviour unchanged.
6. **Remaining pages.** Cart, checkout, account, order pages, fragrance hub and finder, footer, 404: restyled with the same tokens; no layout rework beyond what the tokens need.

## Dark and light mode

- **Default is dark** for every visitor, including those whose device prefers light. The device preference is not used.
- **A switch** in the header (sun/moon icon button, also in the mobile drawer) flips between the two. It has an accessible name that says what it will do ("Switch to light mode" / "Switch to dark mode") and `aria-pressed` is not used because the label changes instead.
- **The choice is remembered** in a cookie (`sc-mode`, `dark` or `light`, one year, `SameSite=Lax`, no personal data). The server reads the cookie when it renders the page, so the right palette is in the first HTML and there is no flash of the wrong colours. No cookie means dark.
- Product images and the footer are checked in both modes (no dark text on dark, no white boxes in dark). Image backgrounds that are white by nature keep a thin line so they do not glare in dark.
- Contrast is asserted for both palettes.

## Rules

- No change to data fetching, routes, cart or checkout logic, search, auth or accessibility behaviour. Existing tests keep passing; new components get tests.
- Real data only: no placeholder products, reviews or Instagram posts. A section with no data does not render. The theme's reviews and Instagram sections stay out until the owner has real content for them.
- No claims about authenticity, shipping or ingredients are added by the redesign. Text on the trust strip is the owner's to supply and is kept configurable.
- Performance does not get worse: fonts are `font-display: swap` and preloaded for the two weights used above the fold; reveal motion uses transform and opacity only; no new runtime dependency unless a stage needs one and the owner agrees.
- Accessibility does not get worse: the axe audit in `apps/storefront/scripts/audit` stays at zero violations on the audited pages at 390 and 1280 px, tap targets stay 44 px, keyboard order and focus rings stay.

## Out of scope

The WordPress PHP, importers, its search sync and wishlist code; the perfumeshop.com.bd pastel look; new features such as quick buy flows beyond the quick view; copy writing; production deployment (Phase 13); SEO (Phase 11).

## Testing and acceptance

- Per stage: Vitest tests for new components and for the data-driven rules (a section hides when empty, mega menu is built from real categories), `tsc`, `next lint`, a production build from the sibling copy, then the audit's accessibility run and a screenshot pass at 320, 390, 768 and 1280 px that the owner reviews.
- Contrast ratios for every text/background token pair in both palettes are asserted in a unit test so a later token change cannot quietly break them; a test covers the cookie (default dark, `light` honoured, junk values ignored).
- Done when the owner confirms each stage on the running site.

## Open items for the owner (assumptions made)

- Dark and light both ship; dark is the default and the visitor can switch (owner decision, 2026-12-04).
- The wordmark is text ("AI Fragrance" in the theme; the storefront currently says "Store"). The store name to use is the owner's call.
- Reviews and Instagram sections are left out until real content exists.
