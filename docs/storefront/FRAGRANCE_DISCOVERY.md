# Fragrance Discovery

How fragrance families, the family pages and the fragrance finder in the storefront (`apps/storefront`) and the family import tooling in the backend (`apps/backend`) work after Phase 10, how the owner fills the data in and what has and has not been verified. This describes only what is implemented.

## Overview

Phase 10 adds a `/fragrance` hub, one page per fragrance family and a finder that combines families, gender, stock and notes. All of it is driven by one owner-supplied metadata field. Nothing is inferred from product names, descriptions or brands. No product is tagged today, so every family page shows its empty state until the owner imports tags.

## Data contract

- **Key.** `metadata.fragrance_family` on the product.
- **Value.** An array of the twelve canonical labels: Fresh, Woody, Oriental, Floral, Citrus, Sweet, Gourmand, Aquatic, Aromatic, Spicy, Oud, Vanilla. Slugs are the lowercase labels.
- **Case.** Reads are case-insensitive and Meilisearch filter equality is case-insensitive.
- **No inference.** A product has a family only when the owner tagged it.
- **One list, three places.** The twelve-family list lives in `apps/backend/src/scripts/helpers/fragrance-families.ts`, `apps/storefront/src/lib/fragrance-families.ts` and the two identical JSON fixtures. They must stay identical.

## How to fill it in

Run the commands from `apps/backend`.

1. Export the template: `FRAGRANCE_OUT=<path> npx medusa exec ./src/scripts/export-fragrance-template.ts`. Columns: `sku,handle,brand,title,families`, one row per variant SKU.
2. Fill the `families` column with names separated by `;` or `,`. Every row of a product must agree. Save the `sku` column as Text so leading zeros and long numbers are kept. Text cells starting with `=`, `+`, `-` or `@` are written with a leading `'`, and the import strips one leading `'` from `sku` and `handle`.
3. Dry run (the default, writes nothing): `FRAGRANCE_CSV=<path> npx medusa exec ./src/scripts/import-fragrance-families.ts`.
4. Write with `FRAGRANCE_APPLY=1`. `FRAGRANCE_CLEAR_EMPTY=1` lets an empty `families` cell remove the tag.
5. Reindex: `npx medusa exec ./src/scripts/reindex-recent-products.ts`. This is needed because exec processes do not reach the running backend's event bus. A single product edited in the admin re-indexes automatically. `REINDEX_SINCE_HOURS` (integer 1 to 720, default 12) sets the lookback.

Run one import at a time (last writer wins). The summary reports rows, products to update, unchanged products, unknown SKUs, unknown families and errors. An unknown SKU or family skips the whole product; nothing is guessed.

## Routes

| Route | Purpose |
| --- | --- |
| `/fragrance` | Hub with the twelve families and their product counts |
| `/fragrance/[family]` | Products tagged with that family (unknown slug gives 404) |
| `/fragrance/finder` | Finder. URL form: `?family=woody,oud&match=all&gender=Men&stock=1&notes=...` |

The product page links each family to `/fragrance/<slug>` (for example `/fragrance/woody`). The side menu and the footer link to the hub.

## How it works

- **Hub counts.** One facet request, cached 300 seconds. A newly tagged family can therefore keep showing "No products tagged yet" and noindex for up to 5 minutes.
- **Family pages.** The store listing, locked to the family in the search client layer, because the Medusa adapter ignores `<Configure filters>`. An empty family page is noindex.
- **Finder.** Uses `<Configure facetFilters>` through a structural fail-closed client and may never mount a widget that calls `refine`. The finder is noindex whenever it has query params.

## Error texts

| Situation | Text shown |
| --- | --- |
| Empty family | No products are tagged <Label> yet. |
| Finder, no family chosen | Choose at least one fragrance family to see matching products. |
| Finder, zero matches | No products match all of these preferences. Try removing one. |
| Search failure | We couldn't load products right now. Please try again. |

## Verification results

Verified in real Chrome on 2026-12-01 against a production build, with 40 temporary test tags applied through the import script and all removed afterwards. The tags were test data; no product fact is asserted.

- Hub counts equal the facet counts for all 12 families. Gourmand was intentionally untagged and shows "No products tagged yet".
- Every one of the 12 family pages listed exactly the tagged products. The Gourmand empty state is noindex. An unknown slug gives 404.
- A family page keeps its lock after a sort change and with a competing `fragrance_family` URL refinement.
- The finder with no family shows the prompt and lists nothing. Woody plus Oud with any-match is the exact union and a reload restores it. All-match is the exact intersection, verified with a real overlap (Aromatic plus Citrus: intersection 1, union 7, de-duplicated). The zero-result text and a gender subset also work.
- Hostile `?notes=fragrance_family:x` and `<script>` family params are safe. The finder is noindex with params. The product page family link goes to `/fragrance/woody`.
- No horizontal overflow at 360, 390, 768 and 1280 px on the hub, a family page, an empty family page and the finder. No page errors.
- Revert confirmed: 0 products with `fragrance_family`, 3,409 products still carry their other metadata, the search facet is empty. The dry run wrote nothing; the apply updated 40/40 with other metadata keys kept.
- **Finding.** An import run through `medusa exec` did not reach the search index until the scoped reindex ran, and a backend restart does not catch up. A scoped in-place reindex indexed 40 documents in about a second and the facet counts were then correct. `reindex-recent-products.ts` wraps that call.

## Not verified

- The finder's gender facet through the live index with real gender data on tagged products, beyond a subset check.
- The notes facet with real values. No notes data exists.
- The Next Data Cache on the POST search request, and React `cache()` per-request de-duplication, in a production build.
- Counts are products, not variants. This is assumed from the per-product index.
- A Redis event bus auto-indexing an exec-run import.
- Other browsers and real touch devices.
- CI.

## Known limits and recorded rulings

- **Family page lock.** Applied in the search client layer, not through `Configure`, because the adapter ignores `filters`.
- **Finder filters.** Uses `Configure facetFilters` with a structural fail-closed wrapper.
- **Notes options shrink** as notes are selected (OR semantics computed under the current notes filter).
- **`NotesGroup` focus helper** never resets its touched flag.
- **A SKU starting with an apostrophe** is stripped on import and then not found.
- **A SKU shared by two products** blocks both.
- **A bare `\r` inside a quoted cell** is not counted in line numbers.
- **The finder page reads `searchParams` in `generateMetadata`.** The route is already dynamic through the layout.

## Owner steps

1. Export the template, tag products, run the dry run, apply, then reindex (see How to fill it in).
2. Check `/fragrance`.
3. Until products are tagged, every family page shows its empty state and is noindex.
4. Once tagged, the fragrance profile on product pages and the `/store` family filter also start working.
