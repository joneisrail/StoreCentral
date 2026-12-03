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
- `tokens.css` holds both palettes (`:root, html[data-mode="dark"]` and `html[data-mode="light"]`) plus the Medusa UI preset variable mapping on `html:root`. That selector is deliberate: the preset's own `:root` / `.dark` values come later in the built stylesheet and would otherwise win.
- Fonts: Cormorant Garamond (300, 400, 400 italic) as `--font-serif`, Jost (400, 500) as `--font-sans`, both through `next/font/google`.
- `src/styles/no-hardcoded-colors.test.ts` fails on literal white/black, grey/gray/neutral/zinc/slate/stone shades, hex and rgb()/hsl() colours in source. Use the tokens. The few allowed exceptions (scrims, decorative art, the swatch list) are listed with reasons at the top of that test.
- To audit one mode: `AUDIT_MODE=light` (or `dark`) with `npm run audit:a11y`.

### Contrast pairs

Ratios are WCAG 2 contrast ratios computed from the hex values.

| Foreground | Background | Ratio | Use |
| --- | --- | --- | --- |
| `charcoal` | `ivory` | 15.76:1 | Body text |
| `charcoal` | `paper` | 16.84:1 | Body text on cards |
| `warm-grey` | `ivory` | 5.15:1 | Secondary text (AA) |
| `warm-grey` | `paper` | 5.50:1 | Secondary text (AA) |
| `gold-deep` | `ivory` | 5.17:1 | Accent text, links (AA) |
| `gold-deep` | `paper` | 5.53:1 | Accent text, links (AA) |
| `paper` | `gold-deep` | 5.53:1 | Text on a gold-deep fill |
| `charcoal` | `gold` | 6.98:1 | Text on the gold button |
| `line-strong` | `ivory` | 3.02:1 | Control borders (3:1 non-text) |
| `line-strong` | `paper` | 3.23:1 | Control borders (3:1 non-text) |
| `gold` | `ivory` | 2.26:1 | Fails AA. Never use for text |

`tokens.test.ts` asserts these thresholds, so a palette change that breaks AA fails the test suite.

## Components

### Button

`@modules/common/components/ui`. Props: `variant` (`primary` | `secondary` | `transparent` | `gold`, default `primary`), `size` (`small` | `medium` | `large`, default `medium`), `isLoading`, plus all native button attributes.

- `primary`: charcoal fill, ivory text, gold-deep on hover.
- `secondary`: paper fill, line-strong border.
- `transparent`: no fill, line fill on hover.
- `gold`: gold fill, charcoal text.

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

## Deferred from the spec

- ProductCardView brand line: the spec's placeholder brand line is not rendered. There is no brand data yet; it returns with the catalog phases.
- Hover image swap on product cards: deferred until a second image exists (multi-image catalog). Cards show the single thumbnail.
- Footer focus ring: the footer sits on the charcoal surface and uses an ivory focus outline, because gold-deep on charcoal is only about 2.97:1.

## Accessibility rules

- Focus ring: every interactive element shows a `gold-deep` ring or outline on `focus-visible`, with a 2px width and an offset.
- Touch targets: interactive controls are at least 44px high on small screens (`min-h-[44px]`, relaxed with `lg:`).
- Reduced motion: transitions and animations use `motion-safe:` or `motion-reduce:transition-none`, so they stop for users who prefer reduced motion.
- Contrast: text meets WCAG AA (4.5:1); non-text UI such as control borders meets 3:1. Use only the pairs listed above.
- Gold is never body text. `gold` (2.26:1 on ivory) is for fills only. For gold-coloured text use `gold-deep`.

## Tailwind limitation: no alpha modifiers on token colours

Token colours are defined as `var(--sc-...)` strings, so Tailwind cannot inject an alpha channel. A class such as `bg-charcoal/40` generates nothing. Use an explicit arbitrary value instead, for example the drawer overlay uses:

```
bg-[rgb(30_29_27/0.4)]
```

## Adding a token

1. Add `--sc-<name>: #rrggbb;` to BOTH palette blocks in `apps/storefront/src/styles/tokens.css` (`:root, html[data-mode="dark"]` and `html[data-mode="light"]`).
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
