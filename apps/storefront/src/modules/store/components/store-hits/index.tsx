"use client"

import { useEffect, useRef } from "react"
import { useHits, useInstantSearch } from "react-instantsearch"

import useSearchSettled from "@lib/hooks/use-search-settled"
import { Text } from "@modules/common/components/ui"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import type { CatalogHit } from "../../types"
import CatalogCard from "./catalog-card"
import SearchPagination from "./pagination"
import type { CatalogView } from "./view-state"

// Cards this far into the list are above the fold on the first paint.
const PRIORITY_CARDS = 4

type StoreHitsProps = {
  hitsPerPage: number
  currencyCode: string
  view?: CatalogView
}

const StoreHits = ({
  hitsPerPage,
  currencyCode,
  view = "grid",
}: StoreHitsProps) => {
  const { items } = useHits<CatalogHit>()
  const { status, error, indexUiState, setIndexUiState } = useInstantSearch()
  const { isSearching, hasNoResultsYet } = useSearchSettled()

  const { page, ...refinements } = indexUiState
  const currentPage = page ?? 1
  const refinementKey = JSON.stringify(refinements)

  const settled = useRef({ page: currentPage, refinementKey })

  useEffect(() => {
    if (!isSearching) {
      settled.current = { page: currentPage, refinementKey }
    }
  }, [isSearching, currentPage, refinementKey])

  const isPagingOnly =
    refinementKey === settled.current.refinementKey &&
    currentPage !== settled.current.page

  const showSkeleton = hasNoResultsYet || (isSearching && isPagingOnly)

  // Drops every refinement, the text query and the page, keeping the sort
  // and the page's own configure. useClearRefinements leaves the query and a
  // bare out-of-range page untouched, so the state is rebuilt directly.
  const resetFilters = () => {
    setIndexUiState((prev) => ({
      ...(prev.sortBy ? { sortBy: prev.sortBy } : {}),
      ...(prev.configure ? { configure: prev.configure } : {}),
    }))
  }

  if (status === "error") {
    return (
      <Text
        className="py-16 text-center text-charcoal"
        data-testid="products-error"
      >
        Couldn&apos;t load products
        {error?.message ? `: ${error.message}` : "."}
      </Text>
    )
  }

  return (
    <>
      {showSkeleton ? (
        <>
          <SkeletonProductGrid
            numberOfProducts={hitsPerPage}
            variant="catalog"
            view={view}
          />
          {hasNoResultsYet && (
            // Holds the pagination's space; once results exist the real
            // pagination stays mounted while paging.
            <div
              aria-hidden="true"
              data-testid="pagination-skeleton"
              className="mt-12 h-11"
            />
          )}
        </>
      ) : !items.length ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <Text
            className="font-serif text-2xl font-light text-charcoal"
            data-testid="no-products"
          >
            No products matched these filters.
          </Text>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-[44px] items-center rounded-soft border border-line-strong bg-paper px-4 text-sm font-medium text-charcoal hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
            data-testid="no-products-clear"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul
          className={
            view === "list"
              ? "grid w-full grid-cols-1 gap-x-6 gap-y-8"
              : "grid w-full grid-cols-2 gap-x-6 gap-y-8 small:grid-cols-3 medium:grid-cols-4"
          }
          data-testid="products-list"
        >
          {items.map((hit, index) =>
            hit.handle ? (
              <li key={hit.objectID}>
                <CatalogCard
                  hit={hit}
                  currencyCode={currencyCode}
                  view={view}
                  priority={index < PRIORITY_CARDS}
                />
              </li>
            ) : null
          )}
        </ul>
      )}
      <SearchPagination />
    </>
  )
}

export default StoreHits
