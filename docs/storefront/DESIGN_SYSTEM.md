# Storefront Design System

Homepage sections and content: see [HOMEPAGE.md](./HOMEPAGE.md).

Reference for the storefront design tokens, shared components and accessibility rules. The storefront is `apps/storefront`.

## Tokens

Tokens are CSS custom properties defined in `apps/storefront/src/styles/tokens.css` and exposed as Tailwind colours in `apps/storefront/tailwind.config.js`. There are two palettes, dark (the default) and light, selected by `html[data-mode]` (see Colour mode below).

| Token (Tailwind name) | CSS variable | Dark (default) | Light | Intended use |
| --- | --- | --- | --- | --- |
| `ivory` | `--sc-ivory` | `#0b0a09` | `#faf8f4` | Page background, hover fill |
| `paper` | `--sc-paper` | `#16140f` | `#ffffff` | Cards, inputs, panels, footer |
| `charcoal` | `--sc-charcoal` | `#f4efe6` | `#111111` | Body text, headings, primary button fill |
| `warm-grey` | `--sc-warm-grey` | `#aaa397` | `#6b665e` | Secondary text, placeholders |
| `line` | `--sc-line` | `#2c2923` | `#e6dfd3` | Dividers, subtle borders, skeletons |
| `line-strong` | `--sc-line-strong` | `#8a8377` | `#978e80` | Borders of form controls (non-text UI) |
| `gold` | `--sc-gold` | `#c8a765` | `#a8894f` | Accent fill, decoration only (too faint for text in light) |
| `gold-deep` | `--sc-gold-deep` | `#d9c18a` | `#7a5f1c` | Focus ring, links, accent text |

The names describe roles, not brightness: `charcoal` is the text colour in both modes (light text on dark, dark text on light), and a "filled" button is `bg-charcoal text-ivory` in both. The dark values come from the owner's ai-fragrance WordPress theme; `gold-deep` is the text-safe gold in each mode.

### Colour mode

- Dark is the default for every visitor, regardless of the device's light/dark preference. The header switch (and the menu) flips it.
- The choice is stored in the `sc-mode` cookie (`dark` or `light`, one year, `SameSite=Lax`, no personal data). The root layout reads it on the server and sets `<html data-mode>`, so the first HTML is already in the right colours. Anything other than exactly `light` is dark (`src/lib/util/color-mode.ts`).
- The root layout also puts the `dark` class on `<html>` in dark mode (the mode toggle flips it together with `data-mode`). Tailwind uses `darkMode: "class"`, and the Medusa UI preset emits `.dark { ... }` values for variables we do not map (`shadow-borders-*`, `shadow-elevation-*`, `bg-ui-bg-disabled` and similar). Without the class those keep their light values on a dark page, for example the unchecked checkout radio border disappeared. Our `html:root` mapping still wins over `.dark` by specificity. There are no `dark:` variants in the source.
- `tokens.css` holds both palettes (`:root, html[data-mode="dark"]` and `html[data-mode="light"]`) plus the Medusa UI preset variable mapping on `html:root`. That selector is deliberate: the preset's own `:root` / `.dark` values come later in the built stylesheet and would otherwise win.
- Fonts: Cormorant Garamond (300, 400, 400 italic) as `--font-serif`, Jost (400, 500) as `--font-sans`, both through `next/font/google`.
- `src/styles/no-hardcoded-colors.test.ts` fails on literal white/black, any Tailwind colour family with a numeric shade (red-500, violet-60 and so on), hex colours, rgb()/hsl()/hwb()/oklch()/lab() literals, and named colours in styles or arbitrary utilities. Comment and `href=` lines are skipped. Use the tokens. The few allowed exceptions (scrims, decorative art, the swatch list) are listed with reasons at the top of that test.
- To audit one mode: `AUDIT_MODE=light` (or `dark`) with `npm run audit:a11y`.

### Contrast pairs

Ratios are WCAG 2 contrast ratios computed from the hex values. Every row is asserted in `tokens.test.ts` for both modes (the Dark and Light columns), so a palette change that breaks a threshold fails the test suite.

| Foreground | Background | Dark | Light | Required | Use |
| --- | --- | --- | --- | --- | --- |
| `charcoal` | `ivory` | 17.27:1 | 17.80:1 | 4.5 | Body text |
| `charcoal` | `paper` | 16.07:1 | 18.88:1 | 4.5 | Body text on cards |
| `warm-grey` | `ivory` | 7.91:1 | 5.37:1 | 4.5 | Secondary text |
| `warm-grey` | `paper` | 7.36:1 | 5.70:1 | 4.5 | Secondary text on cards |
| `gold-deep` | `ivory` | 11.25:1 | 5.69:1 | 4.5 | Accent text, links |
| `gold-deep` | `paper` | 10.47:1 | 6.03:1 | 4.5 | Accent text on cards |
| `error` | `ivory` | 7.15:1 | 5.93:1 | 4.5 | Error text |
| `error` | `paper` | 6.65:1 | 6.29:1 | 4.5 | Error text on cards |
| `success` | `ivory` | 11.35:1 | 6.72:1 | 4.5 | Success text |
| `success` | `paper` | 10.56:1 | 7.13:1 | 4.5 | Success text on cards |
| `on-gold` | `gold` | 8.64:1 | 5.72:1 | 4.5 | Text on the gold button |
| `paper` | `gold-deep` | 10.47:1 | 6.03:1 | 4.5 | Hover text on a gold-deep fill (buttons) |
| `line-strong` | `ivory` | 5.27:1 | 3.05:1 | 3 | Control borders (non-text UI) |
| `line-strong` | `paper` | 4.90:1 | 3.23:1 | 3 | Control borders, unchecked radio ring |
| `gold` | `ivory` | 8.64:1 | 3.11:1 | 3 | Decoration and fills. Not for text in light mode |

Text over a hero photo uses `on-photo` (`#f4efe6`) on a fixed `rgb(30 29 27 / 0.65)` overlay. The test composites the overlay over the worst photos: white gives `#6d6c6b` (4.58:1) and mid grey `#808080` gives `#40403e` (9.07:1), both at least 4.5.

## Components

### Button

`@modules/common/components/ui`. Props: `variant` (`primary` | `secondary` | `transparent` | `gold`, default `primary`), `size` (`small` | `medium` | `large`, default `medium`), `isLoading`, plus all native button attributes.

- `primary`: charcoal fill, ivory text, gold-deep on hover.
- `secondary`: paper fill, line-strong border.
- `transparent`: no fill, line fill on hover.
- `gold`: gold fill, `on-gold` text.

Shape and size contract (theme stage 6): every Button has a 2px radius (`rounded-soft`) and a 44px minimum height at ALL widths, for every `size`. Do not add `h-11`, `lg:min-h-0` or a radius class on a Button; a call site that needs something else is a sign the component is wrong. `IconButton` follows the same rule.

Also in the same module: `Input` (`label` prop), `Checkbox` (`label`, `id`), `Badge` (`color`: green, red, blue, orange, grey, purple), `Heading`, `Text`, `IconButton`.

### Skeleton

`@modules/common/components/skeleton`.

- `Skeleton({ className })`: a pulsing bar. Size it with classes.
- `SkeletonText({ lines = 3 })`: stacked bars, the last one shorter.
- `SkeletonImage({ ratio = "4/5" })`: an image placeholder. `ratio` is `"1/1"`, `"4/5"` or `"16/9"`.

All are `aria-hidden`. The pulse animation is disabled under reduced motion.

### Toast

`@modules/common/components/toast`. `ToastProvider` is mounted in the root layout. Call `useToast()` inside any client component:

```ts
const { toast, dismiss } = useToast()
const id = toast({
  title: "Saved",
  description: "Optional detail",
  tone: "success", // "info" (default) | "success" | "error"
  durationMs: 5000, // default 5000
})
dismiss(id)
```

`error` toasts use `role="alert"`; the others use `role="status"`. Hovering a toast pauses its timer. `useToast` throws outside a provider.

### Drawer

`@modules/common/components/drawer` (default export). Props: `open`, `onClose`, `title`, `side` (`"left"` | `"right"`, default `"right"`), `children`, `className`, and optional `backdropTestId`, `panelTestId`, `closeTestId`. Built on Headless UI `Dialog`, so focus is trapped and Escape closes it. The close button receives initial focus.

### DropdownMenu

`@modules/common/components/dropdown-menu` (default export). Props: `label` (trigger text) and `items`, an array of `{ label, onSelect?, href?, disabled? }`. Items with `href` render as localized links, others as buttons. Keyboard navigation comes from Headless UI `Menu`.

### ProductCardView

`@modules/products/components/product-preview` (named export). A presentational card with no data fetching. Props: `title`, `href`, `thumbnail?` (string or null; a placeholder renders when empty), `priceLabel?`, `originalPriceLabel?` (shows the sale price treatment when set). Titles clamp to two lines. The default export, `ProductPreview`, maps a Medusa product to this view.

More props: `brand?` (a small uppercase warm-grey line above the title, truncated to one line and not rendered when blank), `badges?` (pills over the image corner; each pill is `whitespace-nowrap`, and the group wraps onto further lines and stops short of the actions), `actions?` (a 44px stack inset over the image corner, outside the card link: the wishlist heart, with the quick-view eye below it on catalog cards), `footer?` (below the text, outside the link: quick add), `layout?` (`grid` or `list`) and `priority?` (eager image for the first four cards).

Revealed action rule (grid layout only): from 1024px, on devices that can hover, the footer action and the quick-view eye are hidden (opacity 0) until the card is hovered (`group-hover/card`) or something inside them has keyboard focus (`focus-within`). The hide itself is gated with the nested media query `small:[@media(hover:hover)]:opacity-0`, so touch devices (no hover, including a touch laptop reporting `hover: none`) and everything below 1024px always show both. The list layout always shows the footer and the eye. Anything inside the card having focus (`group-focus-within/card`) reveals the footer and the eye. Hidden controls stay in the tab order and appear when focused. Tab from the card link reaches the heart, then the eye, then the footer button.

Catalog cards (`store/components/store-hits/catalog-card.tsx`) use the first `brand` value of the search hit. The size line from the spec is not shown: the hit carries no size data (sizes appear inside quick view).

### Quick view

`store/components/quick-view` is a dialog opened by the eye button on a catalog card (only for in-stock hits). It loads the product through the server action `getQuickViewProduct` (`src/lib/data/quick-view.ts`) the first time it opens for a handle, then shows the image, brand, title, option picker (when the product has more than one variant), price, availability, an Add to cart button and a View full details link. Add to cart uses `addLineAction`, then refreshes the router so the header and bottom-bar cart badges update, closes the dialog and shows a success toast (the toast sits behind the dialog, so a failed add is also shown inline as an alert and the dialog stays open). A failed load shows an error with Try again and the details link. Escape closes it and focus returns to the eye button. The body scrolls inside the dialog on short screens.

### Listing (`/store`)

The toolbar is a search box, a result count, a sort select and a grid/list toggle (44px buttons). Applied filters show as removable chips with a Clear all link. The filter groups are Brand, Category, Gender, Fragrance family, Notes, Price, In stock and On sale. Below 1024px the filters and sort open in a drawer behind a Filters (n) button; the selected sort is charcoal text with a 2px gold-deep underline. The sort radios are visually hidden (`sr-only`, not `display: none`) so they stay keyboard operable, with a gold-deep ring on the row. Pagination is a numbered list (first pages, an ellipsis, the last page). A result set with no hits shows a serif message and a Clear filters button that resets the query, filters and page but keeps the sort. State lives in the URL (`query`, `page`, `sortBy`, `view`, `refinementList`, `toggle`). The results area has a viewport-high minimum (`ReserveResultsSpace`) so the footer does not jump while hits load. While hits load, `SkeletonProductGrid variant="catalog"` renders cards shaped like the loaded card (4:5 image, brand, two-line title, price and a 44px footer bar, in the current grid or list view) followed by a pagination placeholder, so the loaded grid is not taller than the skeleton.

The `/categories/<handle>` and `/collections/<handle>` pages use the legacy `store/components/pagination` and `refinement-list` components, restyled with tokens: pagination uses the same 44px bordered buttons as the search pagination (`nav` with `aria-label="Pagination"`, `aria-current="page"`), the h1 is serif light, breadcrumb parents are warm-grey with the focus ring, the view toggle row has line borders, and product cards show the brand line. `OptionSelect` (product page and quick view) is themed: 44px buttons with `aria-pressed`, charcoal when selected.

Known gaps: in quick view, option values that are sold out are not marked (only the selected variant's availability is shown), because the product payload carries no per-value stock flag.

## Header and navigation

Theme stage 2. The links come from one model, `buildNavModel` in `src/lib/util/nav-model.ts`, built from the category list, so the header, mega menu and drawer cannot drift apart.

- Header: a sticky 72px bar (`h-[72px]`, hairline `border-line`, `bg-ivory`). Below 1024px (`small`) it is a three-column grid: menu button left, wordmark centred (truncates with an ellipsis when long), search and cart right. From `small` up it is a row: wordmark, primary nav, search field, mode toggle, wishlist, account, cart.
- Primary links: Shop, Fragrance, New Arrivals. New Arrivals links to `/store?sortBy=product%2Fsort%2Fcreated_at%3Adesc`, which the store's sort control shows as "Latest Arrivals".
- Mega menu (Shop, from `small` up): opens on hover, on click and on Enter or Space; closes on Escape (focus returns to the trigger when it was inside), on an outside click, on choosing a link, and 150 ms after the pointer leaves, so a diagonal path from the trigger into the panel keeps it open. The panel hangs off the header (`absolute inset-x-0 top-full`, `z-40`), so it sits directly under the 72px bar and is not clipped. It lists the shop categories (top-level categories except Brands, with up to 8 children each) and the brands grouped by letter in CSS columns, capped at 36 brands, plus an "All brands" link. When there are more brands than the cap, they are spread across the alphabet: brands are grouped by letter (accents ignored, so Élan is E), sorted within each letter, and one brand per letter is taken in letter order, round-robin, until 36 are picked, so every letter is represented before any letter gets a second brand.
- Drawer (below `small`): full-height panel with serif 3xl links (Home, Shop, Fragrance, New Arrivals, Account, Wishlist with count, Cart), the mode toggle and the language select. Shop is a disclosure with the categories when the store has any; otherwise it is a plain link with a Brands link under it.
- Bottom bar (below `small`): a fixed five-item bar (Home, Shop, Search, Wishlist, Cart) with count badges. The Search item opens the same overlay as the header and Escape returns focus to it. The bar has a fixed height of `--bottom-bar-h` (3.5rem, defined in globals.css) plus the safe-area inset (the root layout sets `viewport-fit=cover` so the inset is real on notched phones). The page content has bottom padding of the same variable plus the inset so the footer is never covered, and the free-shipping popup sits above the bar. It is hidden from `small` up.
- Announcement bar: 11px uppercase text with 0.2em tracking in `text-gold-deep` on `bg-paper`, with a dismiss button.
- Search overlay: serif input and messages, `rounded-soft` panel with a `border-line` hairline from 768px up.
- Tokens used: `ivory`, `paper`, `charcoal`, `warm-grey`, `gold-deep`, `line`, `line-strong`, `rounded-soft`, `font-serif`, `font-sans`. No hard-coded colours (`no-hardcoded-colors.test.ts`).
- Rule: Men, Women, Unisex and Offers are not in the navigation until the catalogue has real data behind them (gender and offers metadata). Do not add placeholder links for them.

## Home page

Theme stage 3. Content and Medusa setup are in [HOMEPAGE.md](./HOMEPAGE.md); this is the layout contract.

Section order, top to bottom: announcement bar, hero, brand ribbon, product rails (Best sellers, New arrivals, Trending, and the other collection sections, in `PRODUCT_SECTIONS` order), Shop by brand, statement, Shop by category, Shop by fragrance family, promo banners, editorial blocks, newsletter.

- Empty-section rule: a section whose data is missing renders nothing at all, with no heading, no hairline and no spacing. This covers a missing collection, no brands or categories, no fragrance tags (the family section needs at least one family with products), `statement: null`, empty `promos` or `editorial`, and an unset newsletter URL. Only the hero is always present. Each lookup sits in its own Suspense, so one failing lookup hides only its own section.
- `SectionHeader` (title, optional "View all" link, short gold hairline under the title) is used only by the product rails, Shop by brand, Shop by category and the family section. Promos, editorial and the newsletter repeat the same h2 plus hairline inline. The brand ribbon and the statement have no heading, and the hero has its own h1.
- Hero: `hero.image` is optional. With an image the text switches to the on-photo palette over a flat 0.65 charcoal overlay (data-tone `light`, same in dark and light mode); without one it is a gradient with the normal palette. `hero.secondaryCta` (`{ label, href }`) renders a ghost button beside the primary one. If the image fails to load the hero falls back to the gradient.
- `statement` in `homepageContent`: `{ text, attribution? }` or `null`. A centred serif quote between hairlines.
- Brand ribbon: a marquee of up to 12 brand links under the hero, 40s per loop. The list is rendered twice (the copy is `aria-hidden` with `tabindex=-1`) and the track moves by -50%, so the loop has no gap; each copy is at least 100vw wide. It pauses on hover and while any link has keyboard focus. With fewer than 3 brands it is a static centred row. Under `prefers-reduced-motion: reduce` the copy is hidden and the list is static and wraps, so every brand link stays reachable.
- Product rails (`ProductRail`): a horizontal scroll-snap row below 1024px (cards 70% wide, 45% from 512px, 30% from 768px; `scroll-px-1` so the first card's focus ring is not clipped) and a 4-column grid from 1024px (`small` and `lg` are both 1024px, so only `small:` is used). The loading skeleton renders its cards inside the same `ProductRail` so heights match.
- Family section: one tile per family with at least one product, in vocabulary order, 2 columns below 1024px and 4 from there.
- Promo cards use `border-line` and `bg-paper` with square corners (`rounded-soft` is only on their CTA button). Newsletter and editorial have no rounded card. Promo layout follows the count: 1 promo is centred at `max-w-3xl`, 3 promos are three columns from 1024px, otherwise two columns with an odd last card spanning both. No hard-coded colours.
- Brand ribbon keyboard focus: while a ribbon link has keyboard focus (`group-has-[:focus-visible]`) the marquee stops and the static wrapped list shows, so the focused link is always on screen. Marquee pause is hover and focus only, with no pause button (WCAG 2.2.2 strictly asks for one; owner decision).

## Product page

Theme stage 5. Content and Medusa setup are in [PRODUCT_PAGE.md](./PRODUCT_PAGE.md); this is the layout contract. Page order: gallery and summary column, trust strip, fragrance profile (notes), product details tabs, customer reviews, related products, recently viewed.

- Gallery (`ImageGallery`): one main image in a 4:5 `rounded-soft` frame with a line border, so switching images never changes the page height (measured 0px shift at 320 to 1280). With 2 or more images a thumbnail strip (64px squares, `aria-current` on the selected one, focus ring) sits below; it scrolls horizontally inside its own box (`min-w-0` on the column, grid children and list), so 8 or more thumbnails never widen the page. A single image has no strip. Below 1024px the gallery stacks above the summary, capped at 576px wide and centred (`max-w-xl`), so at 768px the frame is 576 x 720. From 1024px it fills its half of the grid. The gallery remounts (back to image 1) when a variant change swaps the image set.
- Summary column: serif light `h1`, rating summary, price, option selects (only with several variants), quantity, Add to cart with the wishlist heart, Buy now, description. The description renders lines starting with "- " as a bulleted list and other lines as paragraphs (React text only, no HTML). From 1024px it is sticky under the 72px header (`top: calc(72px + 1.5rem)`). Sticky only has room to move when the column is shorter than the gallery; with a long description it scrolls with the page.
- Mobile actions bar: fixed to the bottom (z-50, above the bottom nav) once the main buttons leave the viewport, and hidden while the footer is in view (`useFooterInView`, which observes the `data-site-footer` element), so the footer's last lines stay reachable.
- Notes block (`FragranceProfileSection`): shown only when the product has profile data; rows and note groups hide individually.
- Trust strip: up to 4 owner-supplied items from `trustItems` in `src/lib/content/product-page.ts` (shape and example in PRODUCT_PAGE.md). Between two hairlines, 1 column below 512px, 2 from 512px, up to 4 from 1024px. Empty means nothing is rendered.
- Tabs: Radix accordion (Specifications, Shipping and returns) under a screen-reader-only `h2` "Product details". Opens and closes by click, Enter and Space.
- Reviews: `SectionHeader` (with `id` for `aria-labelledby`), rating summary, list, form or sign-in link. Its loading placeholder is 208px tall (the loaded empty state is 201 to 209px).
- Related products and Recently viewed: `ProductRail` (swipe row below 1024px, 4-column grid above) under a `SectionHeader`. The related skeleton has 8 cards without footers, so its height is within 40px of the loaded section at 320, 390, 768 and 1280 (two rows from 1024px).

## Stage 6 pages: cart, checkout, account, fragrance, errors

Theme stage 6 restyled the remaining pages with the same tokens and no layout rework. With it the six-stage redesign (stages 1 to 6) is complete.

- Form controls: `Input`, `NativeSelect`, `Checkbox` and the delivery radios use `line-strong` borders, `rounded-soft`, a 44px height and the gold-deep focus ring. The decorative dot inside a delivery or payment radio is a non-interactive `span` (a button nested in the radio option fails axe `nested-interactive`). Country selects carry `aria-label="Country"`; autocomplete uses `tel`, never `phone`.
- Cart (`/cart`) and the header cart dropdown: serif `h1`, line-bordered item table (stacked on mobile), a summary panel with the discount code and a primary "Go to checkout" button; the empty state is a centred serif message with a "Continue shopping" link.
- Checkout: serif `h1`, numbered step cards (a check mark once a step is done), shipping and billing address fields in one column below 480px and two columns from 480px, delivery options as bordered radio rows, an order-summary panel. The checkout header has no colour-mode toggle; the page still follows the `sc-mode` cookie and the document mode.
- Stripe card form (`payment-wrapper/stripe-appearance.ts`, `buildStripeAppearance`): the Stripe `appearance` is built from the CSS variables at runtime (no colour literals in source). `StripeWrapper` keys `Elements` by `clientSecret` only, so a mode change never remounts the form (typed data is kept); the appearance is pushed with `elements.update` and changes live. Without Stripe keys the payment step shows the `payment-unavailable` message.
- Account: the signed-out card (sign in, register, forgot password) is a centred bordered card; the nav column only exists when signed in, so the card is centred on the page. Signed in: a 240px nav column from 1024px (a back link on mobile) and serif headings; the overview shows profile completeness, saved addresses and recent orders. Orders list, order detail, addresses, profile and wishlist use the same line-bordered blocks. The order status badge is a `bg-line` span with `text-gold-deep`, `text-success` or `text-charcoal` text (AA contrast in both modes); it does not use the `Badge` colours.
- Fragrance hub (`/fragrance`), family pages and the finder (`/fragrance/finder`): serif `h1` with a short gold rule, bordered family tiles, toggle chips for family, match mode and gender, an "In stock only" checkbox. The finder has no submit button. Until the catalogue is tagged (see FRAGRANCE_DISCOVERY.md) tiles read "No products tagged yet".
- Error pages: `StatusPage` (`@modules/common/components/status-page`) is the shared body of the 404 and error pages (`title`, `message`, optional `children` actions, `role="alert"` for errors). It centres a serif heading, a gold rule, one neutral line and, by default, Shop and Home links styled like Buttons (`PRIMARY_LINK`, `SECONDARY_LINK`). It is used by the store, checkout and root `not-found` and `error.tsx`. `global-error.tsx` does not use it: it must render without the app shell, so it is self-contained and import-free, with inline styles and `colorScheme: "light dark"`.
- Site pages content key: the contact, privacy, terms and customer-service links come from `src/lib/content/site-pages.ts` (`sitePages`, `getSitePageHref`). All four are `null`, so no link to a page that does not exist is rendered (register, account, order pages). Setting a key to a path turns the link on; see [SITE_PAGES.md](./SITE_PAGES.md).

Known gaps after stage 6:

- The real Stripe card form has not been seen in a browser (no keys on the dev machine); only the unit tests for `buildStripeAppearance` and the wrapper keying cover it.
- An order detail page with a real order and the order status badge were not seen (no order can be placed without Stripe).
- The error and global-error pages were not triggered live.
- Mobile cart rows are tight at 390px (small thumbnail, wrapped title); the edit-address card and modal headings still use the shared semibold `Heading`.
- The sign-up sentence still names a Privacy Policy and Terms of Use that do not exist (plain text until those pages are built).
- Intermittently the first Add to cart click on a product page does nothing and a second click works (seen 3 times in about 20 runs; not specific to stage 6). Suspected cause is hydration timing in automated runs; it is under investigation and not caused by this stage. The audit flow now waits for hydration and retries once, recording a finding when the retry was needed.
- The Stripe card form look, font and contrast are unverified without keys: check it live with Stripe test keys in dark and light mode, and check with a screen reader that the card form inside the payment radio row is announced sensibly.
- The mobile account nav is a stacked drill-down list. This is an intentional deviation from the planned pill row.
- The checkout header has no mode toggle (the page follows the `sc-mode` cookie).

## Deferred from the spec

- ProductCardView brand line: rendered from stage 4 on catalog cards (the search hit's brand). Home rails and the product page rails do not pass a brand yet.
- Hover image swap on product cards: deferred until a second image exists (multi-image catalog). Cards show the single thumbnail.
- Footer focus ring: the footer sits on the charcoal surface and uses an ivory focus outline, because gold-deep on charcoal is only about 2.97:1.

## Accessibility rules

- Focus ring: every interactive element shows a `gold-deep` ring or outline on `focus-visible`, with a 2px width and an offset.
- Touch targets: interactive controls are at least 44px high on small screens (`min-h-[44px]`; Buttons keep 44px at every width). In the catalog listing (toolbar, pagination, card footer controls, option buttons) targets stay 44px at all widths.
- Reduced motion: transitions and animations use `motion-safe:` or `motion-reduce:transition-none`, so they stop for users who prefer reduced motion.
- Contrast: text meets WCAG AA (4.5:1); non-text UI such as control borders meets 3:1. Use only the pairs listed above.
- Gold is never body text. `gold` (3.11:1 on ivory in light mode, below AA for text) is for fills only. For gold-coloured text use `gold-deep`.

## Tailwind limitation: no alpha modifiers on token colours

Token colours are defined as `var(--sc-...)` strings, so Tailwind cannot inject an alpha channel. A class such as `bg-charcoal/40` generates nothing. Use an explicit arbitrary value instead, for example the drawer, modal and search scrims use a black scrim (a charcoal one would lighten the near-black dark page):

```
bg-[rgb(0_0_0/0.6)]
```

## Adding a token

1. Add `--sc-<name>: #rrggbb;` to BOTH palette blocks (a token that is the same in both modes, like `on-photo`, goes in the separate `:root` block instead) in `apps/storefront/src/styles/tokens.css` (`:root, html[data-mode="dark"]` and `html[data-mode="light"]`).
2. Add `"<name>": "var(--sc-<name>)"` under `theme.extend.colors` in `apps/storefront/tailwind.config.js`.
3. Add the hex check and any contrast assertions to `apps/storefront/src/styles/tokens.test.ts`.
4. Add a swatch to the `swatches` (dark) and `lightSwatches` lists in `apps/storefront/src/app/[countryCode]/(main)/design-system/swatches.ts` and a row to the tables above. `swatches.test.ts` compares that list with `tokens.css` in both directions, so it fails if the swatch is forgotten or its hex differs.

## Viewing the preview

Run the storefront dev server and open `/<countryCode>/design-system`, for example `http://localhost:8000/us/design-system`. The page shows the tokens with contrast ratios, the type scale, buttons, form controls, badges, product cards, drawer, dropdown menu, toasts and skeletons, all with fixture data.

The page is only available outside production. When `NODE_ENV` is `production` it returns a 404 (`isPreviewEnabled` in `design-system/gate.ts`). It is also marked `noindex`.

## Verification results

Date: 2026-11-25. Run on branch storefront-phase-2 after the final fix wave (re-run after the last commit of the phase).

- Typecheck (tsc --noEmit): 0 errors.
- Unit tests (vitest, apps/storefront): 18 files, 112 tests, all pass.
- Lint (next lint): 0 errors, 3 warnings that were there before this phase (react-hooks/exhaustive-deps in checkout and product-actions).
- Deploy workflow tests (node --test deploy/*.test.mjs): 66 pass, 0 fail.
- Production build (next build) from a copy outside the worktree: exit 0, fonts fetched. The first attempt failed because side-menu held a lone Latin-1 byte (invalid UTF-8); fixed and a test now checks every source file is valid UTF-8.
- Secret scan of .next/static for sk_live, sk_test and whsec_: no matches.
- Built server against the local backend: /us, /us/store, a product page and /us/cart return 200. /us/design-system returns 404 in production as intended. The home page shows the store name (checked again after the fix wave with NEXT_PUBLIC_STORE_NAME set to a custom value: it appears 7 times on the home page), no "Medusa Store" text, and the charcoal footer band.

Not checked: pages were not opened in a browser, so there are no screenshots and no check of layout jump, fonts as rendered, focus rings, the drawer or the toasts on real screens; no real catalog (4 demo clothing products locally); checkout payment; the Docker image build; the first CI run.
