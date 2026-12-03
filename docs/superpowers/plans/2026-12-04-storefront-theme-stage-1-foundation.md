# Storefront Theme Stage 1: Foundation (dark and light tokens, mode switch, fonts) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the storefront two palettes (dark default, light) from the owner's ai-fragrance theme, a header switch that remembers the visitor's choice, and the theme's two fonts, without changing any behaviour.

**Architecture:** Colours already flow through `--sc-*` CSS variables into Tailwind names (`ivory`, `paper`, `charcoal`, `warm-grey`, `line`, `line-strong`, `gold`, `gold-deep`) and into the Medusa UI preset variables in `src/styles/tokens.css`. Stage 1 gives those variables a dark and a light value set keyed on `html[data-mode]`, makes the root layout read an `sc-mode` cookie so the right set is in the first HTML, adds a client toggle that flips the attribute and writes the cookie, swaps the fonts, and replaces hard-coded colours so nothing stays white or grey in dark mode.

**Tech Stack:** Next 15.5, React 19, Tailwind 3, `next/font/google`, Vitest (jsdom for components via `src/test/render.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` (stage 1 of 6).

## Global Constraints

- No change to data fetching, routes, cart, checkout, search, auth. Existing Vitest suite stays green; `tsc`, `next lint` (errors fail `next build`) and a production build from the sibling copy (`C:\Users\jonei\sc-build\storefront`, `robocopy /MIR /XD node_modules .next StoreCentral .audit /XF package.json tsconfig.tsbuildinfo`, unset `NODE_ENV` in the shell) must pass.
- Default mode is `dark` for everyone, including visitors whose device prefers light. Cookie `sc-mode`, value `dark` or `light`, max-age one year, `Path=/`, `SameSite=Lax`, no personal data. Any other cookie value means dark.
- Text/background contrast: normal text 4.5:1 or better, large text and UI borders/controls 3:1 or better, in both palettes.
- Reduced motion: no new motion that ignores `prefers-reduced-motion`.
- Tap targets stay 44 px; the axe audit stays at zero violations on the audited pages at 390 and 1280 px in both modes.
- Store name text is read from `NEXT_PUBLIC_STORE_NAME` (`getStoreName()` in `src/lib/util/store-name.ts`); stage 1 does not rename the store. The owner sets that variable.
- Fonts: Cormorant Garamond weights 300 and 400 plus 400 italic, Jost weights 400 and 500, loaded with `next/font/google` (`display: "swap"`), exposed as `--font-serif` and `--font-sans`. The Tailwind stacks in `tailwind.config.js` keep their `var(--font-*)` first entry and generic last entry (`font-fallbacks.test.ts` asserts it).
- Windows, CRLF working copies; write LF, let git normalise.

## Palette (token values, both modes)

| Variable | Dark (default) | Light |
|---|---|---|
| `--sc-ivory` (page) | `#0b0a09` | `#faf8f4` |
| `--sc-paper` (cards, fields, panels) | `#16140f` | `#ffffff` |
| `--sc-charcoal` (text) | `#f4efe6` | `#111111` |
| `--sc-warm-grey` (muted text) | `#aaa397` | `#6b665e` |
| `--sc-line` (hairlines) | `#2c2923` | `#e6dfd3` |
| `--sc-line-strong` (field borders) | `#8a8377` | `#978e80` |
| `--sc-gold` (decorative accent) | `#c8a765` | `#a8894f` |
| `--sc-gold-deep` (links, interactive text) | `#d9c18a` | `#7a5f1c` |

Rulings recorded here: the theme's light page colour `#FAF8F4` is used as the page; cards stay white in light (the theme has no white, the storefront's cards already are) and `#16140f` in dark. `--sc-gold-deep` is the text-safe gold in each mode (the theme's `#A8894F` on `#FAF8F4` is below 4.5:1, so it is kept for decoration only). `--sc-line` is stored as an opaque hex (the theme's translucent line, flattened on the page colour) so contrast maths in tests stays exact.

## Review Focus

- A visitor with no cookie, a cookie with junk (`sc-mode=%00`, `sc-mode=LIGHT `, an over-long value) or a cookie set to `light`: the rendered `data-mode` must be `dark`, `dark`, `light` respectively; junk never reaches the HTML attribute.
- The toggle is keyboard operable, announces what it will do, and survives a reload (cookie written with the right attributes).
- A page that still hard-codes white or grey (new code added later) must fail a test, not slip through.
- Images with white backgrounds on a dark page must not glare or lose their edge.
- Cached/prerendered pages must not serve the wrong mode to the next visitor (root layout reads the cookie, so the app stays dynamic: confirm no route becomes statically cached with a fixed mode).

---

### Task 1: Mode helper (`src/lib/util/color-mode.ts`)

**Files:**
- Create: `apps/storefront/src/lib/util/color-mode.ts`
- Test: `apps/storefront/src/lib/util/color-mode.test.ts`

**Interfaces:**
- Produces:
  - `export type ColorMode = "dark" | "light"`
  - `export const MODE_COOKIE = "sc-mode"`
  - `export const DEFAULT_MODE: ColorMode` (`"dark"`)
  - `export const parseMode(value: string | undefined | null): ColorMode` (exactly `"light"` gives light, everything else gives dark)
  - `export const otherMode(mode: ColorMode): ColorMode`
  - `export const modeCookieString(mode: ColorMode): string` returning `sc-mode=<mode>; Path=/; Max-Age=31536000; SameSite=Lax` (add `; Secure` only when passed `secure: true` as an optional second argument)

- [ ] **Step 1: Write the failing test.** Cases: `parseMode("light")` is `"light"`; `parseMode("dark")`, `undefined`, `null`, `""`, `"LIGHT"`, `"light "`, `"\u0000"`, a 500-character string are all `"dark"`; `otherMode` flips both ways; `modeCookieString("light")` equals the exact string above; `modeCookieString("dark", true)` ends with `; Secure`; `MODE_COOKIE` is `"sc-mode"`.
- [ ] **Step 2: Run** `npx vitest run src/lib/util/color-mode.test.ts` from `apps/storefront`; expect FAIL (module missing).
- [ ] **Step 3: Implement** the exports above in `color-mode.ts` (pure functions, no imports).
- [ ] **Step 4: Run the test; expect PASS.**
- [ ] **Step 5: Commit** `feat(storefront): colour mode helper`.

### Task 2: Palettes in `tokens.css`, with a contrast test

**Files:**
- Modify: `apps/storefront/src/styles/tokens.css`
- Test: `apps/storefront/src/styles/tokens.test.ts`

**Interfaces:**
- Consumes: the palette table above.
- Produces: `tokens.css` where `:root, html[data-mode="dark"]` carries the dark values, `html[data-mode="light"]` the light values, both also set `color-scheme: dark` / `light`; the Medusa preset variables (`--bg-base` ... `--fg-interactive-hover`) are defined once on `:root` in terms of the `--sc-*` variables (unchanged mapping, so they follow the mode); `body { background: var(--sc-ivory); color: var(--sc-charcoal); }` stays.

- [ ] **Step 1: Write the failing test.** `tokens.test.ts` reads `tokens.css`, extracts the `--sc-*` hex values from the dark block and the light block, and asserts for each mode: charcoal on ivory, charcoal on paper, warm-grey on ivory, warm-grey on paper, gold-deep on ivory, gold-deep on paper are each >= 4.5 (WCAG relative-luminance contrast, implement the formula in the test); `line-strong` on ivory and on paper >= 3; `gold` on ivory >= 3. Also assert both blocks define all eight `--sc-*` names with a `#rrggbb` value and that the dark block applies to `:root` (so a page with no attribute is dark).
- [ ] **Step 2: Run; expect FAIL** (only one palette exists today).
- [ ] **Step 3: Rewrite `tokens.css`** with the two value sets, `color-scheme`, and the shared preset-variable mapping; update the file's header comment (no longer "light mode only").
- [ ] **Step 4: Run; expect PASS.** If a pair misses its ratio, adjust that hex (only `gold-deep` and `warm-grey` are free to move) and record the final value in the commit message.
- [ ] **Step 5: Commit** `feat(storefront): dark and light design tokens`.

### Task 3: Root layout reads the cookie; fonts swap

**Files:**
- Modify: `apps/storefront/src/app/layout.tsx`
- Test: `apps/storefront/src/app/layout.test.tsx`

**Interfaces:**
- Consumes: `parseMode`, `MODE_COOKIE` (Task 1). `cookies()` from `next/headers`.
- Produces: `RootLayout` becomes `async`, awaits `cookies()`, sets `<html lang="en" data-mode={parseMode(cookie)} className={...}>`. Fonts: `Cormorant_Garamond({ weight: ["300","400"], style: ["normal","italic"], variable: "--font-serif", display: "swap", subsets: ["latin"] })` and `Jost({ weight: ["400","500"], variable: "--font-sans", display: "swap", subsets: ["latin"] })`.

- [ ] **Step 1: Write the failing test** (mock `next/headers` `cookies` and `next/font/google` as the repo's other layout tests do; check `src/app` tests for the existing style first). Cases: no cookie renders `data-mode="dark"`; `sc-mode=light` renders `light`; junk renders `dark`; `lang="en"` kept.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement** the async layout and font change. Do not wrap the cookie read in try/catch beyond what `parseMode` already handles; if `cookies()` throws outside a request, let it throw.
- [ ] **Step 4: Run; expect PASS.** Run `font-fallbacks.test.ts` too.
- [ ] **Step 5: Commit** `feat(storefront): render the saved colour mode; use Cormorant and Jost`.

### Task 4: Mode toggle component and placement

**Files:**
- Create: `apps/storefront/src/modules/layout/components/mode-toggle/index.tsx`
- Modify: `apps/storefront/src/modules/layout/templates/nav/index.tsx` (icon in the header icon group, next to search/account/cart), `apps/storefront/src/modules/layout/components/side-menu/index.tsx` (also in the drawer)
- Test: `apps/storefront/src/modules/layout/components/mode-toggle/mode-toggle.test.tsx`

**Interfaces:**
- Consumes: `ColorMode`, `otherMode`, `modeCookieString`, `parseMode` (Task 1).
- Produces: `export default function ModeToggle({ className }: { className?: string })`, a client component (`"use client"`). It reads the current mode from `document.documentElement.dataset.mode` on mount (initial render uses `dark`, then syncs, to avoid hydration mismatch), renders a `<button type="button" data-testid="mode-toggle">` with `aria-label` `Switch to light mode` when current is dark and `Switch to dark mode` when light, `min-h-[44px] min-w-[44px]`, focus ring classes the header icons use, and an inline sun or moon SVG (`aria-hidden`). On click it sets `document.documentElement.dataset.mode` to `otherMode(current)` and sets `document.cookie = modeCookieString(next, location.protocol === "https:")`.

- [ ] **Step 1: Write the failing test** (jsdom, `src/test/render.tsx`): starts labelled `Switch to light mode` when `<html data-mode="dark">`; click flips the attribute to `light`, label becomes `Switch to dark mode`, `document.cookie` contains `sc-mode=light`; works the other way; the button is a `button` with accessible name and no `aria-pressed`; a click handler failure (cookie write throws, simulated with a getter) still flips the attribute.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement the component and place it in the nav and the side menu** (existing nav and side-menu tests must still pass; extend `nav.test.tsx` with one assertion that `mode-toggle` renders).
- [ ] **Step 4: Run the new test and the nav and side-menu tests; expect PASS.**
- [ ] **Step 5: Commit** `feat(storefront): colour mode switch in header and menu`.

### Task 5: Replace hard-coded colours, with a guard test

**Files:**
- Modify: every non-test file under `apps/storefront/src` that uses `bg-white`, `text-white`, `bg-black`, `text-black`, `bg-grey-*`, `text-grey-*`, `border-grey-*`, `bg-ui-*`, `text-ui-*`, `border-ui-*`, `#hex` colours in class names or inline styles (about 78 hits in about 25 files; list them with `grep -rnE` first and keep the list in the task report). Mapping: white surfaces and grey-0/5/10 become `bg-paper` (cards, fields) or `bg-ivory` (page areas); text-grey-50..90 and text-black become `text-charcoal` or `text-warm-grey`; border-grey-* becomes `border-line` or `border-line-strong`; `text-white` on a filled button becomes `text-ivory` (the page colour) over `bg-charcoal`; `bg-ui-*`/`text-ui-*` keep working only because tokens map their variables, so leave them unless the colour is wrong in dark.
- Modify (images): the thumbnail/gallery containers (`src/modules/products/components/thumbnail`, image gallery) get `border border-line` so white-background photos keep an edge in dark mode.
- Test: `apps/storefront/src/styles/no-hardcoded-colors.test.ts`

**Interfaces:**
- Produces: a test that walks `src/**/*.{ts,tsx,css}` (excluding `*.test.*`, `tokens.css`, `src/styles/tokens.test.ts`, and an explicit allowlist array at the top of the test with a reason for each entry) and fails on `\b(bg|text|border|ring|from|to|via)-(white|black)\b`, `\b(bg|text|border)-grey-\d+\b`, and `#[0-9a-fA-F]{3,8}\b` inside class strings; the failure message lists file:line.

- [ ] **Step 1: Write the guard test first;** run it; expect FAIL listing every hit (this list is the work list).
- [ ] **Step 2: Fix the hits file by file** using the mapping above. Where a hit has no clean mapping (for example the Stripe card element or a third-party widget), add it to the allowlist with the reason.
- [ ] **Step 3: Run the guard test; expect PASS.** Run the full affected component tests as you go (`npx vitest run src/modules`), fix snapshot or class-name assertions that referenced old classes.
- [ ] **Step 4: Visual check at the end of the task:** build is not needed yet; do it in Task 6.
- [ ] **Step 5: Commit** `refactor(storefront): use theme tokens instead of hard-coded colours`.

### Task 6: Verify on a production build, both modes

**Files:**
- Modify: `apps/storefront/scripts/audit/lib/browser.mjs` (or wherever the audit builds its browser context; find it first): read `AUDIT_MODE` (`dark` default or `light`) and add the cookie `sc-mode=<mode>` for the base URL host to the context; document it in `scripts/audit/README` or the `run.mjs` header if one lists env knobs.
- Test: add one test in the existing audit lib tests for the cookie option (whatever helper builds the context options).

**Interfaces:**
- Consumes: `MODE_COOKIE` name `sc-mode` (hard-code the string in the script; the script is plain `.mjs`).

- [ ] **Step 1: Add `AUDIT_MODE` support with a test;** run `npx vitest run scripts`.
- [ ] **Step 2: Full gates from `apps/storefront`:** `npx tsc --noEmit`, `npx vitest run` (about 10 minutes), then the production build from the sibling copy, restart `:8000` (kill the listener, clear `.next/cache/fetch-cache`, `unset NODE_ENV`, `npx next start -p 8000`).
- [ ] **Step 3: Axe audit in both modes** (use `scratchpad/baseline.sh` style: export the publishable key from the main `.env` into the command environment only; `AUDIT_MODE=dark` then `AUDIT_MODE=light`, kinds `a11y`): expect zero violations at 390 and 1280 on all nine pages in both modes. Any violation is fixed in this task (token value, class) and the audit repeated.
- [ ] **Step 4: Screenshot pass** with Chrome through `playwright-core` (`PLAYWRIGHT_CORE_PATH`): home, store, product, cart, sign-in, fragrance hub, fragrance finder at 390 and 1280 in each mode, saved under the scratchpad. Look at every image; list defects found (invisible text, white boxes, lost borders) and fix them before reporting. Confirm the toggle changes the page and a reload keeps the choice, and that a fresh browser (no cookie) is dark.
- [ ] **Step 5: Commit** `chore(storefront): audit mode option` (code only; audit output stays git-ignored).

### Task 7: Docs

**Files:**
- Modify: `docs/storefront/DESIGN_SYSTEM.md` (palettes table, mode cookie, fonts, the guard test and how to add a colour), `docs/storefront/IMPLEMENTATION_PLAN.md` (add a "Theme redesign" row: stage 1 done, stages 2 to 6 pending).

- [ ] **Step 1: Update both files** (match their existing style; CRLF if the file uses it; check with `git ls-files --eol`).
- [ ] **Step 2: Commit** `docs(storefront): theme stage 1 design system notes`.
