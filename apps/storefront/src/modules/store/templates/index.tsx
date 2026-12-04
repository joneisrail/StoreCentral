"use client"

import type { SearchClient } from "instantsearch.js"
import { history } from "instantsearch.js/es/lib/routers"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Configure, InstantSearch, useInstantSearch } from "react-instantsearch"

import {
  createLockedSearchClient,
  PRODUCT_INDEX_NAME,
  searchClient,
  type LockedFilter,
} from "@lib/search-client"
import ReserveResultsSpace from "@modules/store/components/reserve-results-space"
import StoreHits from "@modules/store/components/store-hits"
import {
  applyViewToUrl,
  createPush,
  createStateMapping,
  type CatalogRoute,
  readViewFromSearch,
  type CatalogView,
} from "@modules/store/components/store-hits/view-state"
import CurrentRefinements from "@modules/store/components/store-refinements/current-refinements"
import FilterDrawer from "@modules/store/components/store-refinements/filter-drawer"
import StoreRefinements from "@modules/store/components/store-refinements"
import SortSelect from "@modules/store/components/store-refinements/sort-select"
import StoreSearchBox from "@modules/store/components/store-search-box"
import ViewToggle from "@modules/store/components/view-toggle"

const PRODUCT_LIMIT = 12

const ResultCount = () => {
  const { results } = useInstantSearch()
  const total = results?.nbHits

  if (typeof total !== "number") {
    return null
  }

  return (
    <p
      className="text-sm text-warm-grey"
      aria-live="polite"
      data-testid="result-count"
    >
      {total === 1 ? "1 product" : `${total} products`}
    </p>
  )
}

const StoreTemplate = ({
  currencyCode,
  initialView = "grid",
  lockedFilter,
  heading,
}: {
  currencyCode: string
  initialView?: CatalogView
  /**
   * Restricts every request to `attribute = value`. It is not part of the URL
   * state, and the matching refinement group and chip are not rendered.
   */
  lockedFilter?: LockedFilter
  /** Replaces the "All products" page heading. */
  heading?: string
}) => {
  const lockedAttribute = lockedFilter?.attribute
  const lockedValue = lockedFilter?.value
  const client = useMemo(
    () =>
      lockedAttribute !== undefined && lockedValue !== undefined
        ? createLockedSearchClient({
            attribute: lockedAttribute,
            value: lockedValue,
          })
        : searchClient,
    [lockedAttribute, lockedValue]
  )
  const [view, setView] = useState<CatalogView>(initialView)
  // Read by the routing state mapping on every URL write.
  // Seeded from the URL up front so the router's first write keeps the param.
  const viewRef = useRef<CatalogView>(
    typeof window === "undefined"
      ? initialView
      : readViewFromSearch(window.location.search)
  )

  const updateView = useCallback((next: CatalogView) => {
    viewRef.current = next
    setView(next)
  }, [])

  // The view param is not InstantSearch state: restore it after mount (no
  // window on the server) and again on back and forward.
  useEffect(() => {
    const sync = () => updateView(readViewFromSearch(window.location.search))

    sync()
    window.addEventListener("popstate", sync)

    return () => window.removeEventListener("popstate", sync)
  }, [updateView])

  const changeView = useCallback(
    (next: CatalogView) => {
      updateView(next)
      // A view-only change does not touch InstantSearch state, so the router
      // never writes it: update the URL here, keeping every other param.
      const url = applyViewToUrl(window.location.href, next)

      if (url !== window.location.href) {
        window.history.replaceState(window.history.state, "", url)
      }
    },
    [updateView]
  )

  const routing = useMemo(
    () => ({
      // The router writes after a 400ms debounce; `push` re-applies the view
      // at that moment so a refine-then-toggle inside the window keeps it.
      router: history<CatalogRoute>({
        push: createPush(() => viewRef.current),
      }),
      stateMapping: createStateMapping(
        PRODUCT_INDEX_NAME,
        () => viewRef.current,
        lockedAttribute
      ),
    }),
    [lockedAttribute]
  )

  return (
    <div className="py-6 content-container" data-testid="category-container">
      <div className="mb-8">
        <h1
          className="font-serif text-3xl font-light text-charcoal small:text-4xl"
          data-testid="store-page-title"
        >
          {heading ?? "All products"}
        </h1>
      </div>

      <ReserveResultsSpace>
        <InstantSearch
          indexName={PRODUCT_INDEX_NAME}
          searchClient={client as unknown as SearchClient}
          routing={routing}
          future={{ preserveSharedStateOnUnmount: true }}
        >
          <Configure hitsPerPage={PRODUCT_LIMIT} />
          <FilterDrawer
            currencyCode={currencyCode}
            hideFamily={Boolean(lockedFilter)}
          />
          <div className="flex flex-col small:flex-row small:items-start small:gap-x-8">
            <aside
              aria-label="Filters"
              className="hidden small:block small:w-[250px] small:shrink-0 small:py-4"
            >
              <StoreRefinements
                currencyCode={currencyCode}
                hideFamily={Boolean(lockedFilter)}
              />
            </aside>
            <div className="w-full min-w-0">
              <StoreSearchBox />
              <CurrentRefinements
                currencyCode={currencyCode}
                excludedAttributes={lockedAttribute ? [lockedAttribute] : undefined}
              />
              <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-line py-3">
                <ResultCount />
                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-4 gap-y-2">
                  <SortSelect currencyCode={currencyCode} />
                  <ViewToggle view={view} onChange={changeView} />
                </div>
              </div>
              <StoreHits
                hitsPerPage={PRODUCT_LIMIT}
                currencyCode={currencyCode}
                view={view}
              />
            </div>
          </div>
        </InstantSearch>
      </ReserveResultsSpace>
    </div>
  )
}

export default StoreTemplate
