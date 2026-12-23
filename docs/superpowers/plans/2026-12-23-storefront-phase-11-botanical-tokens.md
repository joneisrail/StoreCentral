# Storefront Phase 11: Botanical Design Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add botanical-green and champagne CSS tokens (both palettes) to `tokens.css` so later phases (petal layer, cursor bloom, fragrance mist, parallax botanicals) have brand-consistent, contrast-verified colors to draw from. No component renders with these tokens yet — this phase changes nothing visible.

**Architecture:** Extend the existing `--sc-*` token set in `tokens.css` with three more role names (`botanical`, `botanical-deep`, `champagne`) per mode, exactly like the existing `gold`/`gold-deep` pair, and expose them as Tailwind color keys the same way the existing eight are exposed. Extend `tokens.test.ts`'s existing contrast harness to cover the new names instead of writing a new one.

**Tech Stack:** Tailwind 3 (vendored `@medusajs/ui-preset`), Vitest 4 (jsdom not required — this test reads the CSS file as text).

**Spec:** `C:\Users\jonei\Downloads\AI_Fragrance_Claude_Project_Handoff.md` (Section 3, Visual Direction) — champagne `#D8C29A`, botanical green `#344B3B`, deep forest `#1F3026`.

## Global Constraints

- Work only in `apps/storefront/src/styles/tokens.css`, `apps/storefront/src/styles/tokens.test.ts`, `apps/storefront/tailwind.config.js`. No semicolons, double quotes, 2-space indent (repo `AGENTS.md`).
- No attribute on `<html>` means **dark** mode (`:root, html[data-mode="dark"]` is the unqualified default) — this plan does not change that. Flipping the site's default mode to light is a separate, larger decision outside this phase's scope; do not touch the `:root, html[data-mode="dark"]` / `html[data-mode="light"]` selector structure itself.
- New light-mode values, exact (from the spec): `--sc-botanical: #344b3b`, `--sc-botanical-deep: #1f3026`, `--sc-champagne: #d8c29a`.
- New dark-mode values (spec gives none for dark; these are tuned so `botanical`/`botanical-deep` clear the same contrast bars the existing dark-mode `gold`/`gold-deep` pair clears, against the dark-mode `ivory`/`paper` roles which are near-black): `--sc-botanical: #a9c4a4`, `--sc-botanical-deep: #8fae8e`, `--sc-champagne: #e8d2a0`. If a chosen value fails its test, adjust that one hex minimally and record it as a `Ruling:` in the commit body (same rule Phase 2 used).
- `champagne` is a decorative wash (meant to sit under/behind other content in the later mist effect), not text or a standalone UI border — it is deliberately excluded from both contrast buckets below. Confirmed in both modes: `#d8c29a` on light-mode `ivory` (`#faf8f4`) is 1.64:1, and `#e8d2a0` on dark-mode `ivory` (`#0b0a09`) is 13.34:1 — the two modes are not comparable on this token, which is exactly why it carries no contrast assertion.
- Run from `apps/storefront`: `yarn typecheck`, `yarn lint`, `yarn test src/styles/tokens.test.ts` green before commit (set `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_test NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000` for lint, matching Phase 2's note).

## Review Focus

- A reviewer skimming `tokens.css` must not be able to mistake `champagne` for a text-safe token — the lack of a contrast assertion for it must read as a deliberate, documented exception (see Global Constraints), not a gap the plan forgot.
- The exact-set assertion in `tokens.test.ts` (`defines all eleven mode --sc-* names`) must be updated to the new count/name list in the same step that adds the new names, or it fails for the wrong reason (missing names) rather than the right one.
- Tailwind color keys for the three new tokens must follow the existing `var(--sc-...)` indirection (`tokens: { DEFAULT: "var(--sc-botanical)" }` pattern used by `gold`/`gold-deep`), not literal hex, or dark/light mode switching silently breaks for them while every other color keeps working.
- The `html:root` preset-variable mapping block only consumes `ivory`/`paper`/`charcoal`/`warm-grey`/`line`/`line-strong`/`gold`/`gold-deep` today; the new tokens must not be force-fit into that block (they have no preset variable to back) — this plan creates standalone Tailwind utilities (`bg-botanical`, `text-botanical-deep`, `bg-champagne`), not preset remaps.
- A later phase will read these tokens from component code; if the Tailwind key names here don't match what Phase 12 expects (`botanical`, `botanical-deep`, `champagne`), that phase's implementer has to come back and rename — the Interfaces block below is the contract those phases must match.

---

### Task 1: Botanical and champagne tokens

**Files:**
- Modify: `apps/storefront/src/styles/tokens.css`
- Modify: `apps/storefront/src/styles/tokens.test.ts`
- Modify: `apps/storefront/tailwind.config.js`

**Interfaces:**
- Produces: CSS variables `--sc-botanical`, `--sc-botanical-deep`, `--sc-champagne` on both the dark selector (`:root, html[data-mode="dark"]`) and the light selector (`html[data-mode="light"]`), per the exact values in Global Constraints. Tailwind color keys `botanical`, `botanical-deep`, `champagne` (utilities `bg-botanical`, `text-botanical-deep`, `border-botanical`, `bg-champagne`, etc.), each `var(--sc-<name>)`. Later phases (`PetalLayer`, `FragranceMist`, `ParallaxBotanicals`) consume these three Tailwind color keys by name; no other interface is exposed.

- [ ] **Step 1: Extend `tokens.test.ts` with the new names and assertions, expect it to fail**

  - Add `"botanical"`, `"botanical-deep"`, `"champagne"` to the `NAMES` array (so `MODE_NAMES` picks them up automatically, bringing the per-mode count from eleven to fourteen).
  - Add two new rows to the `text` contrast array (checked at `>= 4.5`): `["botanical-deep", "ivory"]`, `["botanical-deep", "paper"]`.
  - Add one new row to the `ui` contrast array (checked at `>= 3`): `["botanical", "ivory"]`.
  - Do **not** add `champagne` to either array — add a standalone test instead:

    ```ts
    describe("champagne (decorative, no contrast requirement)", () => {
      it("is defined in both modes as #rrggbb", () => {
        const dark = values(block(DARK_SELECTOR))
        const light = values(block(LIGHT_SELECTOR))
        expect(dark.champagne).toMatch(/^#[0-9a-f]{6}$/)
        expect(light.champagne).toMatch(/^#[0-9a-f]{6}$/)
      })
    })
    ```

- [ ] **Step 2: Run `yarn test src/styles/tokens.test.ts`, expect FAIL**

  Expected failures: the exact-set assertion (new names not yet in `tokens.css`), the new contrast rows (values undefined), the new champagne test (undefined).

- [ ] **Step 3: Add the tokens to `tokens.css`**

  In the dark block (`:root, html[data-mode="dark"]`), after `--sc-gold-deep: #d9c18a;`, add:

  ```css
  --sc-botanical: #a9c4a4;
  --sc-botanical-deep: #8fae8e;
  --sc-champagne: #e8d2a0;
  ```

  In the light block (`html[data-mode="light"]`), after `--sc-gold-deep: #7a5f1c;`, add:

  ```css
  --sc-botanical: #344b3b;
  --sc-botanical-deep: #1f3026;
  --sc-champagne: #d8c29a;
  ```

- [ ] **Step 4: Add the three Tailwind color keys in `tailwind.config.js`**

  In `theme.extend.colors`, alongside the existing `gold`/`"gold-deep"` entries, add:

  ```js
  botanical: "var(--sc-botanical)",
  "botanical-deep": "var(--sc-botanical-deep)",
  champagne: "var(--sc-champagne)",
  ```

- [ ] **Step 5: Run `yarn test src/styles/tokens.test.ts`, expect PASS**

  If any contrast assertion fails, adjust that one token's hex minimally (keep the rest of Global Constraints' values) and re-run; note the adjustment as a `Ruling:` line in the commit message.

- [ ] **Step 6: Run `yarn typecheck` and `yarn lint` in `apps/storefront`, expect PASS**

- [ ] **Step 7: Commit**

  ```bash
  git add apps/storefront/src/styles/tokens.css apps/storefront/src/styles/tokens.test.ts apps/storefront/tailwind.config.js
  git commit -m "feat(storefront): botanical and champagne design tokens"
  ```
