import {
  createInstantSearchAdapter,
  type MedusaSdkLike,
} from "@medusajs/instantsearch-adapter"

import { sdk } from "@lib/config"

export const PRODUCT_INDEX_NAME = "product"

/**
 * The currencies the product index holds prices in, one field set each. Keep
 * in sync with `PRICE_CURRENCIES` in the backend's `src/search/product.ts`.
 */
export const SEARCH_PRICE_CURRENCIES = ["eur", "usd"]

export type PriceField =
  | "min_price"
  | "max_price"
  | "original_price"
  | "on_sale"

/**
 * The indexed currency to read prices in for a region. A region whose currency
 * the index doesn't hold falls back to the first one, so the listing still
 * shows a price rather than none.
 */
export const indexedCurrency = (currencyCode: string) => {
  const code = currencyCode.toLowerCase()
  return SEARCH_PRICE_CURRENCIES.includes(code)
    ? code
    : SEARCH_PRICE_CURRENCIES[0]
}

export const priceAttribute = (field: PriceField, currencyCode: string) =>
  `${field}_${indexedCurrency(currencyCode)}`

export type LockedFilter = { attribute: string; value: string }

const buildSearchClient = (lock?: LockedFilter) =>
  createInstantSearchAdapter({
    sdk: sdk as unknown as MedusaSdkLike,
    path: "/store/search",
    additionalSearchParameters: {
      search_options: {
        match_strategy: "last",
      },
      // The adapter drops Algolia's `filters` string and merges `facetFilters`
      // by array index, so the lock rides on the adapter's own filter layer:
      // a Medusa filter object, ANDed into every request (including
      // facet-value searches), escaped for Meilisearch by the backend.
      ...(lock
        ? { filters: { [lock.attribute]: { $eq: lock.value } } }
        : {}),
    },
    // Range widgets read `facets_stats`, which the adapter only produces for
    // fields listed here. The price fields are declared with a `stats` facet on
    // the index, which is what makes the stats available at all.
    numericAttributes: SEARCH_PRICE_CURRENCIES.flatMap((currency) => [
      `min_price_${currency}`,
      `max_price_${currency}`,
    ]),
  }).searchClient

/**
 * Shared by the navbar search drawer and the store listing. An empty query
 * searches rather than short-circuiting, which is what the listing needs to
 * show every product before anything is refined.
 */
export const searchClient = buildSearchClient()

/**
 * A client whose every request is also restricted to `attribute = value`. The
 * restriction is not InstantSearch state, so nothing in the URL can change it.
 */
export const createLockedSearchClient = (lock: LockedFilter) =>
  buildSearchClient(lock)
