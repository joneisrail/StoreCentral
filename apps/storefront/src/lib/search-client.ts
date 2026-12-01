import {
  createInstantSearchAdapter,
  type MedusaSdkLike,
} from "@medusajs/instantsearch-adapter"

import { sdk } from "@lib/config"
import { FRAGRANCE_FAMILIES } from "@lib/fragrance-families"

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

type SearchRequest = { params?: Record<string, unknown> | string }

const readParams = (request: SearchRequest): Record<string, unknown> => {
  const params = request.params

  if (typeof params !== "string") {
    return params ?? {}
  }

  const out: Record<string, unknown> = {}

  new URLSearchParams(params).forEach((value, key) => {
    try {
      out[key] = JSON.parse(value)
    } catch {
      out[key] = value
    }
  })

  return out
}

/** `attribute:value` split at the FIRST colon, as the adapter does. */
const isVocabularyFacet = (item: unknown, attribute: string) => {
  if (typeof item !== "string") {
    return false
  }
  const separator = item.indexOf(":")

  return (
    separator > 0 &&
    item.slice(0, separator) === attribute &&
    FRAGRANCE_FAMILIES.some((f) => f.label === item.slice(separator + 1))
  )
}

/**
 * Structural, not textual: the top-level facetFilters must hold an entry (a
 * string or an OR group) whose items are ALL `attribute:<vocabulary label>`.
 * A value that merely contains the text does not count.
 */
export const hasFamilyFilter = (request: SearchRequest, attribute: string) => {
  const facetFilters = readParams(request).facetFilters

  if (!Array.isArray(facetFilters)) {
    return false
  }

  return facetFilters.some((entry) => {
    const items = Array.isArray(entry) ? entry : [entry]

    return (
      items.length > 0 &&
      items.every((item) => isVocabularyFacet(item, attribute))
    )
  })
}

const emptyResult = (request: SearchRequest) => {
  const params = readParams(request)
  const hitsPerPage =
    typeof params.hitsPerPage === "number" ? params.hitsPerPage : 20
  const page = typeof params.page === "number" ? params.page : 0

  return {
    hits: [],
    nbHits: 0,
    page,
    nbPages: 0,
    hitsPerPage,
    processingTimeMS: 0,
    query: "",
    params: "",
    facets: {},
  }
}

const emptyFacetResult = () => ({
  facetHits: [],
  exhaustiveFacetsCount: true,
  processingTimeMS: 0,
})

/**
 * The finder's client. Every request must carry a family filter (see
 * `hasFamilyFilter`); one that does not is answered with an empty result and
 * never reaches the network, so the finder cannot list the catalogue, or a
 * partly filtered slice of it, by accident (it fails closed). Facet-value
 * searches are guarded the same way.
 */
export const createRequiredFilterSearchClient = (
  attribute: string,
  inner: Record<string, unknown> = searchClient as never
) => {
  const call = (name: string, requests: SearchRequest[], rest: unknown[]) =>
    (inner[name] as (...args: unknown[]) => Promise<unknown>)(requests, ...rest)

  return {
    ...inner,
    async search(requests: SearchRequest[], ...rest: unknown[]) {
      const allowed = requests.map((r) => hasFamilyFilter(r, attribute))
      const sent = requests.filter((_, i) => allowed[i])
      const response = sent.length
        ? ((await call("search", sent, rest)) as { results: unknown[] })
        : { results: [] }
      let next = 0

      return {
        ...response,
        results: requests.map((request, i) =>
          allowed[i] ? response.results[next++] : emptyResult(request)
        ),
      }
    },
    async searchForFacetValues(requests: SearchRequest[], ...rest: unknown[]) {
      const allowed = requests.map((r) => hasFamilyFilter(r, attribute))
      const sent = requests.filter((_, i) => allowed[i])
      const response = sent.length
        ? ((await call("searchForFacetValues", sent, rest)) as unknown[])
        : []
      let next = 0

      return requests.map((_, i) =>
        allowed[i] ? response[next++] : emptyFacetResult()
      )
    },
  }
}
