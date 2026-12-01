# Storefront Phase 10: Fragrance Discovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fragrance hub, twelve family pages and a finder built only on the owner-supplied `metadata.fragrance_family` through the existing search index, plus the scripts that let the owner tag products in bulk.

**Architecture:** One canonical list of the twelve families (copied, with a drift test, into backend scripts and the storefront). Backend scripts export a CSV template and import tagged families into product metadata (dry run by default, merge-only). The storefront reuses the Phase 6 search client and the `/store` listing: the hub reads facet counts, a family page is the store listing locked to one family value, and the finder is a preferences UI over the same index with a shareable URL.

**Tech Stack:** Medusa v2.21.2 scripts (`medusa exec`, `updateProductsWorkflow`), Meilisearch via the Medusa search provider, Next 15.5, react-instantsearch, Vitest, Jest (backend), real Chrome via playwright-core.

**Spec:** `docs/superpowers/specs/2026-12-01-storefront-phase-10-fragrance-discovery-design.md`

## Global Constraints

- Never invent fragrance characteristics: no parsing of names, descriptions or brands into families; no scent descriptions or longevity/projection claims anywhere; every family shown on a product comes from its `fragrance_family` metadata.
- The twelve families, in this order, with slugs: Fresh `fresh`, Woody `woody`, Oriental `oriental`, Floral `floral`, Citrus `citrus`, Sweet `sweet`, Gourmand `gourmand`, Aquatic `aquatic`, Aromatic `aromatic`, Spicy `spicy`, Oud `oud`, Vanilla `vanilla`. Stored value is the canonical label (for example `["Woody","Oud"]`); reads are case-insensitive.
- Import writes only the `fragrance_family` key (all other metadata keys kept); default is a dry run; `FRAGRANCE_APPLY=1` writes; unknown SKUs/families are reported and skipped, never guessed; re-running is idempotent.
- Existing code to build on, not replace: `src/lib/util/fragrance-profile.ts` and `modules/products/components/fragrance-profile` (the product page already shows "Family"), `modules/store/templates/index.tsx` (`StoreTemplate`), `modules/store/components/store-refinements/*` (`FAMILY_ATTRIBUTE = "fragrance_family"`, `NOTES_ATTRIBUTE`, `GENDER_ATTRIBUTE`, `IN_STOCK_ATTRIBUTE`), `lib/search-client.ts`.
- Errors shown to shoppers are fixed text: "We couldn't load products right now. Please try again."; unknown or malformed `family`/`gender` URL values are ignored, never echoed unescaped.
- Storefront tests: Vitest beside the code; `npx vitest run <paths>`; `npx tsc --noEmit` 0 errors; `ESLINT_USE_FLAT_CONFIG=false npx eslint <files>` exit 0 (`next lint` errors fail `next build`). Backend tests from `apps/backend`: `TEST_TYPE=unit NODE_OPTIONS=--experimental-vm-modules npx jest --runInBand --forceExit <paths>`; unit specs named `*.unit.spec.ts` inside `__tests__` folders; never test files in `src/scripts`, `src/api` route folders or other folders Medusa loaders import (put script tests under `src/scripts/__tests__` only if the existing scripts do, else `src/__tests__/scripts`; check `src/scripts/__tests__`).
- Tailwind 3 tokens only (`ivory paper charcoal warm-grey line line-strong gold gold-deep`, `font-serif`), no alpha on CSS-var colours, touch targets at least 44 px, no horizontal overflow at 360/390/768/1280 px.
- Keep product listing pages' caching behaviour: do not add `cookies()`/dynamic APIs to components that are currently static; the hub may use a short-lived fetch cache.
- `next build` from a sibling copy outside the worktree (see Phase 9: robocopy the storefront to `C:\Users\jonei\sc-build\storefront` excluding node_modules/.next, keep its renamed package.json and node_modules junction); remove junctions with `[IO.Directory]::Delete(path)` before any recursive delete. Backend route/script files need a backend restart under `medusa develop`.
- Mocks hid real defects in Phases 6 to 9: the controller verifies in real Chrome against the live index.

## Review Focus

1. Import safety: a bad CSV (BOM, quotes, `;` vs `,`, blank rows, duplicate SKUs, a families cell like "Woody; Oud ; woody") never corrupts metadata, never drops other keys, and never writes without `FRAGRANCE_APPLY=1`. Task 1.
2. A family page lists exactly the products tagged with that family (Meilisearch filter value quoting, labels containing spaces or case differences), and an unknown slug is 404 not an empty page. Tasks 2 and 3.
3. Empty states are honest and not indexed: zero-product family, finder with no matches, hub counts equal the real facet counts, search outage shows fixed text. Tasks 2 to 4.
4. Finder URL state: hostile or malformed `family`/`gender` values are ignored; any vs all semantics are correct; reload and back/forward restore state; notes facet shown only when it has values. Task 4.
5. The locked family filter on the store listing cannot be removed or overridden by the URL or by the refinement UI. Task 3.

---

### Task 1: Family vocabulary and the CSV scripts (backend)

**Files:**
- Create: `apps/backend/src/scripts/helpers/fragrance-families.ts`, `apps/backend/src/scripts/helpers/fragrance-csv.ts`, `apps/backend/src/scripts/export-fragrance-template.ts`, `apps/backend/src/scripts/import-fragrance-families.ts`, `apps/backend/src/__tests__/fixtures/fragrance-families.json` (shared fixture: the twelve `{slug,label}` in order)
- Test: `apps/backend/src/__tests__/scripts/fragrance-families.unit.spec.ts`, `apps/backend/src/__tests__/scripts/fragrance-csv.unit.spec.ts`, `apps/backend/src/__tests__/scripts/import-fragrance-plan.unit.spec.ts` (look at how existing script helper tests are laid out under `src/scripts/helpers` / `src/scripts/__tests__` and follow that)

**Interfaces:**
- Produces: `FRAGRANCE_FAMILIES: ReadonlyArray<{slug: string; label: string}>`; `canonicalFamily(input: string): string | null` (trim, case-insensitive, returns the canonical label or null); `parseFamilyCell(cell: string): { families: string[]; unknown: string[] }` (separators `;` or `,`, de-duplicated, canonical order of first appearance); `parseCsv(text: string): Array<Record<string,string>>` (RFC-4180 quotes, BOM stripped, CRLF/LF, blank lines skipped, header names lowercased and trimmed); `planImport(rows, products): { updates: Array<{id: string; sku?: string; handle?: string; families: string[]; current: string[]}>; unchanged: number; unknownSkus: string[]; unknownFamilies: Array<{line: number; value: string}>; errors: Array<{line:number; message:string}> }` as a pure function (no DB); the import script reads `FRAGRANCE_CSV` (path), `FRAGRANCE_APPLY` (`1` writes), `FRAGRANCE_CLEAR_EMPTY` (`1` lets an empty families cell clear the key); the export script writes `FRAGRANCE_OUT` (default `fragrance-template.csv` in the cwd) with columns `sku,handle,brand,title,families`.

- [ ] **Step 1: Write failing tests:** vocabulary equals the shared fixture (twelve entries, exact order and slugs); `canonicalFamily(" woody ")` -> `"Woody"`, `"OUD"` -> `"Oud"`, `"Musky"` -> null; `parseFamilyCell("Woody; Oud ; woody")` -> `{families:["Woody","Oud"], unknown:[]}` and `"Woody, Leathery"` -> unknown `["Leathery"]`; `parseCsv` handles a BOM, quoted commas, doubled quotes, CRLF and blank lines; `planImport`: matches by `sku` (case-insensitive) or `handle`, a SKU on two products updates both or reports ambiguity (decide and test: report in `errors`, skip), unknown SKU listed, unchanged product counted not updated, empty families cell is skipped unless `clearEmpty` is set, other metadata keys never appear in the planned write (the plan carries only `families`), malformed row (no sku and no handle) in `errors` with its line number.
- [ ] **Step 2:** run, fail. **Step 3:** implement the helpers and scripts. The import script loads products with their variants' SKUs via the Query module (`query.graph` on `product` with `id, handle, metadata, variants.sku`), prints the plan summary (counts and the first 20 unknowns), writes only when `FRAGRANCE_APPLY=1` through `updateProductsWorkflow` with `metadata: { ...existingMetadata, fragrance_family: families }` in batches of 50 (merge the existing metadata object so no key is lost; leave unchanged products alone), and ends with a line telling the owner to confirm the facet in `/store` and, if counts do not change, to run `npx medusa exec ./src/scripts/sync-search-settings.ts` or restart the backend. Check how product updates reach the search index (the Phase 6 provider, `SEARCH_ARCHITECTURE.md`) and say in the report whether a metadata-only update re-indexes automatically; if not, make the script trigger the same reindex path the repo already uses and document it.
- [ ] **Step 4:** tests green, `npx tsc --noEmit -p apps/backend` no new errors (existing `setup-stripe-payments.ts` errors are known). **Step 5: Commit** `feat(backend): fragrance family template export and CSV import scripts`.

### Task 2: Storefront vocabulary, hub page and navigation links

**Files:**
- Create: `apps/storefront/src/lib/fragrance-families.ts`, `apps/storefront/src/lib/data/fragrance-counts.ts`, `apps/storefront/src/app/[countryCode]/(main)/fragrance/page.tsx`, `apps/storefront/src/modules/fragrance/components/family-tile/index.tsx`, `apps/storefront/src/modules/fragrance/templates/hub.tsx`, `apps/storefront/src/__fixtures__/fragrance-families.json` (same content as the backend fixture)
- Modify: header side menu (`modules/layout/components/side-menu`) and footer (`modules/layout/templates/footer/index.tsx`) to add a "Fragrance" link
- Test: beside each new file

**Interfaces:**
- Produces: `FRAGRANCE_FAMILIES` (same shape and order as Task 1), `familyFromSlug(slug: string): {slug,label} | undefined`, `familyHref(slug: string): string` (`/fragrance/<slug>`); `getFamilyCounts(): Promise<{ ok: true; counts: Record<string, number> } | { ok: false }>` returning counts keyed by canonical label from one search request with the `fragrance_family` facet distribution (`limit: 0`; verify the request shape against the live endpoint with curl first: `POST http://localhost:9000/store/search` with the publishable key from `apps/storefront/.env`; revalidate about 5 minutes; never throws); hub template props `{ counts: Record<string,number> | null }`.

- [ ] **Step 1: Write failing tests:** vocabulary equals the fixture; `familyFromSlug("WOODY")` is undefined or lower-cased consistently (decide: exact lowercase slugs only; `familyFromSlug("Woody")` undefined); `getFamilyCounts` with a faked client returns counts keyed by label, treats a case-variant facet key (for example "woody") as the canonical family, ignores non-vocabulary facet values, returns `{ok:false}` on a throw or a non-OK response; hub renders twelve tiles in order, a count text "N products" (singular "1 product") for tagged families, "No products tagged yet" for zero (no count number, no link-less tile: still a link), the fixed retry text and no counts when `counts` is null, a link to the finder, and no scent descriptions; token guard test over `modules/fragrance/**` copied from `modules/account/token-guard.test.ts`.
- [ ] **Step 2:** fail. **Step 3:** implement; hub page title "Fragrance families"; nav and footer links "Fragrance" -> `/fragrance`. **Step 4:** tests, `tsc`, eslint. **Step 5: Commit** `feat(storefront): fragrance hub with real counts`.

### Task 3: Family pages (store listing locked to one family) and product-page links

**Files:**
- Create: `apps/storefront/src/app/[countryCode]/(main)/fragrance/[family]/page.tsx`, `apps/storefront/src/modules/fragrance/templates/family-page.tsx`
- Modify: `modules/store/templates/index.tsx` (optional prop `lockedFilter?: { attribute: string; value: string }`), `modules/store/components/store-refinements/index.tsx` (hide the family group when locked), `modules/products/components/fragrance-profile/index.tsx` and `lib/util/fragrance-profile.ts` (family value becomes links to the family pages for vocabulary families; text for anything else)
- Test: beside each; extend `modules/store/templates/store-template.test.tsx`

**Interfaces:**
- Consumes: Task 2 `familyFromSlug`, `getFamilyCounts`.
- Produces: `StoreTemplate` accepts `lockedFilter`; the filter is applied as a `<Configure filters=...>` entry (value quoted and escaped for Meilisearch: `fragrance_family = "Woody"`) in every state, is not part of the URL state mapping (the URL cannot add, remove or change it), and the family refinement group and any "current refinement" chip for it are not rendered. The family page: unknown slug -> `notFound()`; heading is the family label (font-serif); metadata title `"<Label> fragrances"`-style with only the label (no scent claims); when `getFamilyCounts` reports 0 for the family the page shows "No products are tagged <Label> yet." with links to `/fragrance` and `/store` and `robots: { index: false }`; when counts are unavailable it still renders the listing. The product page "Family" row renders each vocabulary family as a link to `/fragrance/<slug>` and unknown values as plain text.

- [ ] **Step 1: Write failing tests:** `StoreTemplate` with `lockedFilter` passes the exact filter string to `Configure` (use the existing real-InstantSearch + recording fake client approach from Phases 6/7 tests, not a mock of InstantSearch), a URL carrying a competing `fragrance_family` refinement does not remove the lock, the family group is absent when locked and present otherwise (existing tests unchanged); family page: unknown slug 404, empty family text and noindex, label with a quote or space is escaped in the filter, heading; product family row: `"Woody, Oud"` -> two links, `"Leathery"` -> plain text, empty -> no row.
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** full storefront suite for `modules/store`, `modules/products`, `modules/fragrance`, `app`; `tsc`; eslint. **Step 5: Commit** `feat(storefront): family pages and family links on products`.

### Task 4: Fragrance finder

**Files:**
- Create: `apps/storefront/src/app/[countryCode]/(main)/fragrance/finder/page.tsx`, `apps/storefront/src/modules/fragrance/templates/finder.tsx`, `apps/storefront/src/modules/fragrance/components/finder-form/index.tsx`, `apps/storefront/src/lib/util/finder-state.ts`
- Test: beside each

**Interfaces:**
- Consumes: Task 2 vocabulary; Task 3 `StoreHits`-style product cards from `modules/store/components/store-hits` (reuse the card and wishlist heart).
- Produces: `parseFinderState(params: Record<string,string|string[]|undefined>): FinderState` and `serializeFinderState(state: FinderState): string` where `FinderState = { families: string[] /* canonical labels, vocabulary only, max 12 */; match: "any" | "all"; genders: Array<"Men"|"Women"|"Unisex">; inStock: boolean; notes: string[] }`; URL form `?family=woody,oud&match=all&gender=Men&stock=1&notes=...` (slugs in the URL, labels in state; anything not in the vocabulary / gender list is dropped; `notes` values are length-capped and de-duplicated and only offered when the notes facet has values). `buildFinderFilter(state): string | null` producing the Meilisearch filter: families joined with `OR` for any and `AND` for all (each `fragrance_family = "<Label>"`), genders OR-joined and ANDed with the family clause, `in_stock = true`, notes OR-joined; null when no family is selected.

- [ ] **Step 1: Write failing tests:** parse/serialize round trip; hostile values (`<script>`, `woody,,;oud`, 500-char values, repeated keys, an array param) are dropped or capped and never reach the page markup; `buildFinderFilter` any/all/gender/stock/notes combinations as exact strings; quoting of labels; null when no family; component tests with the real InstantSearch + recording fake client: selecting two families issues one search with the OR filter, toggling all changes the filter to AND, result count text, zero-match state "No products match all of these preferences. Try removing one." without widening, no preference selected shows the hub link and issues no product query, reload restores state from the URL, notes group absent when the facet is empty and present when it has values, search failure shows the fixed text, 44 px targets and `aria-pressed` on family chips.
- [ ] **Step 2:** fail. **Step 3:** implement (client component, URL updated with `history.replaceState`/router so back/forward and sharing work). **Step 4:** tests, `tsc`, eslint. **Step 5: Commit** `feat(storefront): fragrance finder`.

### Task 5: Real-browser verification and docs (controller)

- [ ] Restart the backend with the final code; build and run the storefront from the sibling copy. Apply a throwaway tagging (about 30 products across several families, including one family left empty and one product with two families, via the Task 1 import script with `FRAGRANCE_APPLY=1` and a CSV in the scratchpad), confirm the facet counts in `/store`, then run the Chrome checks: hub counts equal the facet counts; each tagged family page lists exactly the tagged products; empty family text and noindex; unknown slug 404; finder any vs all against the equivalent `/store` filter; gender; in-stock; URL restore on reload and back; zero-result state; product page family links; nav links; layouts at 360/390/768/1280 px with zero overflow; no page errors. **Then revert the test tagging** (re-import an empty-family CSV with `FRAGRANCE_CLEAR_EMPTY=1`, or restore metadata from a pre-run export) and confirm every `fragrance_family` is gone again.
- [ ] Write `docs/storefront/FRAGRANCE_DISCOVERY.md` (data contract, how to fill and import, reindex, routes, verification results marked as test data, "Not verified") and one row each in `docs/storefront/IMPLEMENTATION_PLAN.md` and `TECH_STACK.md`.
