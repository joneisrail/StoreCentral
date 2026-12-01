# Storefront Phase 10: Fragrance Discovery

Brief: `apps/storefront/CLAUDE.md`, Phase 10. Rules from the brief: explore by twelve families (Fresh, Woody, Oriental, Floral, Citrus, Sweet, Gourmand, Aquatic, Aromatic, Spicy, Oud, Vanilla); dedicated family collection pages; a finder where customers select preferences and discover matching products; "Use actual product metadata and search indexes. Do not invent fragrance characteristics."

## What was found (read from the dev database and code, 2026-12-01)

- 3,431 products, all published. None has a description. Product metadata holds only `source`, `dept`, `supplier`, `supplier_item`, `country_of_origin`, `upc`, `gender`. No fragrance family, notes or concentration exists on any product. No collections, tags or product types exist; categories are brands plus Women/Men/sets.
- The search index already reads `fragrance_family`, `notes`, `gender`, `concentration` from product metadata (`apps/backend/src/search/product.ts`, `toMetadataValues`: a comma string or an array, de-duplicated, capped). `fragrance_family` is filterable and facetable. The `/store` page already has a "Fragrance family" refinement group (`FAMILY_ATTRIBUTE`); it is empty because no product carries the key.
- A few product names contain a family word (oud 144, floral 21, fresh 20, aquatic 15, woody 11, spicy 9, oriental 8, citrus 7, sweet 7, vanilla 6; gourmand and aromatic none). A name mention is not a verified scent claim and is not used as data.
- `/collections/[handle]` and `/store` exist (Phase 4 and 6); there is no fragrance route.

## Goal

A shopper can browse the twelve families from a hub, open a page per family listing the products the owner has tagged with that family, and use a finder to combine preferences and see matching products. Every fact shown comes from product metadata through the search index. Where nothing is tagged, pages say so plainly.

## Decisions (owner: "take recommended")

- **Source of truth: `metadata.fragrance_family`** on each product, a list of the twelve family names (case-insensitive on read; stored as the canonical label, for example `["Woody", "Oud"]`). The owner supplies it; nothing is inferred from names, descriptions or brands.
- **How the owner supplies it:** a CSV import script and a CSV template export script (below), and the existing admin product metadata editor for single products.
- **No name matching, no guessed families, no fallback section.** Product names are never parsed for families.
- **Notes and concentration** (also indexed) are offered in the finder only when at least one product has values for them (the facet is non-empty); the finder never shows an empty facet.

## Design

1. **Vocabulary.** One module `apps/storefront/src/lib/fragrance-families.ts` exports the twelve families as `{ slug, label }` in the brief's order (`fresh`, `woody`, `oriental`, `floral`, `citrus`, `sweet`, `gourmand`, `aquatic`, `aromatic`, `spicy`, `oud`, `vanilla`), `familyFromSlug(slug)` and `labelsFromParam(...)`. The backend scripts carry their own copy of the same list in `apps/backend/src/scripts/helpers/fragrance-families.ts`; a test in each app asserts the list equals a shared fixture so they cannot drift.
2. **Backend, import script** `apps/backend/src/scripts/import-fragrance-families.ts` (`medusa exec`). Input: a CSV path in `FRAGRANCE_CSV` with columns `sku,families` (families separated by `;` or `,`; a `handle` column is accepted instead of `sku`). Validation: every family must be one of the twelve (case-insensitive, canonicalised); unknown values and unknown SKUs are reported and skipped, never guessed. Default is a dry run that prints counts (products matched, would change, unknown SKUs, unknown families); `FRAGRANCE_APPLY=1` writes. Writes merge only the `fragrance_family` key into existing metadata (all other keys kept) through `updateProductsWorkflow`; unchanged products are not rewritten; re-running is idempotent. An empty families cell clears the key only with `FRAGRANCE_CLEAR_EMPTY=1`. After a write the script prints how to confirm the search index picked it up (and reindex if product updates do not sync).
3. **Backend, template export** `apps/backend/src/scripts/export-fragrance-template.ts`: writes a CSV of `sku,handle,brand,title,families` (families prefilled from current metadata, else empty) so the owner can fill it in a spreadsheet. Read-only.
4. **Storefront, hub** `/[countryCode]/fragrance`: a tile per family in the brief's order with the real product count from the search facet (`fragrance_family` distribution, one request, cached briefly), a link to the family page, and a link to the finder. Families with zero products render with "No products tagged yet" and no count claim. No descriptive scent copy is written for any family (no invented characteristics).
5. **Storefront, family pages** `/[countryCode]/fragrance/[family]`: slug validated against the vocabulary (unknown slug is 404). The product listing is the existing search-driven listing pre-filtered on `fragrance_family:<Label>` so sort, price, brand, availability and pagination behave as on `/store`. An empty family shows "No products are tagged {Label} yet." with links back to the hub and to `/store`, and sets `robots: noindex`. Page title and heading are the family label only.
6. **Storefront, finder** `/[countryCode]/fragrance/finder`: the shopper selects any number of families (match any family selected, with an "all selected" toggle), optionally gender (real `gender` metadata: Men, Women, Unisex), in-stock only, and, only when the facet has values, notes. Results update as preferences change, show the match count, use the same product cards and wishlist heart, and share a URL (`?family=woody,oud&gender=Men`) that restores the state. With no preference selected it shows the hub link, not all products. A combination with no matches says so and suggests removing a preference (it never widens silently). The finder reads only the search index.
7. **Storefront, integration.** A "Fragrance" link in the header navigation and footer; the product page shows "Fragrance family: Woody, Oud" (links to the family pages) only when the product has the key, nothing otherwise; search overlay behaviour unchanged.
8. **Docs.** `docs/storefront/FRAGRANCE_DISCOVERY.md`: data contract (key, canonical labels, CSV format), how to fill and import, how to reindex, route list, verification results, "Not verified".

## Error handling

- Search unavailable: hub shows the families without counts and a fixed retry line; family and finder pages show the fixed text "We couldn't load products right now. Please try again." (no raw errors).
- Malformed `family` parameter values are ignored, never echoed into the page unescaped.
- Import script: a malformed CSV row is reported with its line number and skipped; the run never half-writes a product.

## Testing and acceptance

- Backend (Jest): CSV parsing (quoted fields, `;`/`,` separators, BOM, blank rows), family canonicalisation and rejection, merge-not-clobber of other metadata keys, dry run writes nothing, idempotent re-run, clear-empty flag; the template export shape; vocabulary equals the shared fixture.
- Storefront (Vitest): vocabulary helpers, hub with and without counts, unknown slug 404, empty family noindex and text, finder URL parsing/serialising (hostile values), any/all toggle, empty-facet hiding for notes, product page family line only when present, token guard on new modules.
- Real Chrome against a production build and the live index: verification needs data, so a throwaway tagging of a small set of products (clearly labelled test data in the report, for example 30 products across several families) is applied before the checks and **reverted afterwards**; the report states that the tags were test data and that no product facts were asserted. Checks: hub counts equal the facet counts; each family page lists exactly the tagged products and every card carries the tag; an empty family shows its text; the finder returns the same products as the equivalent `/store` filter; any vs all; gender; URL restore on reload; zero-result state; product page family line; layouts at 360/390/768/1280 px without overflow; no page errors.

## Out of scope

Scent quiz, recommendations or "similar fragrances", AI or inferred tagging, scent descriptions and longevity or projection claims, notes pyramids, per-family SEO copy and structured data (Phase 11), importing data from external fragrance databases, admin UI for tagging beyond the standard metadata editor.
