"use client"

import type { SearchClient } from "instantsearch.js"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Configure,
  InstantSearch,
  useHits,
  useInstantSearch,
  useRefinementList,
} from "react-instantsearch"

import useSearchSettled from "@lib/hooks/use-search-settled"
import {
  createRequiredFilterSearchClient,
  PRODUCT_INDEX_NAME,
} from "@lib/search-client"
import {
  EMPTY_FINDER_STATE,
  FINDER_FAMILY_ATTRIBUTE,
  FINDER_NOTES_ATTRIBUTE,
  finderToFacetFilters,
  isFinderNote,
  paramsFromSearch,
  parseFinderState,
  serializeFinderState,
  type FinderState,
} from "@lib/util/finder-state"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import FinderForm, {
  chipClass,
} from "@modules/fragrance/components/finder-form"
import SectionHeader from "@modules/home/components/section-header"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import ReserveResultsSpace from "@modules/store/components/reserve-results-space"
import CatalogCard from "@modules/store/components/store-hits/catalog-card"
import SearchPagination from "@modules/store/components/store-hits/pagination"
import type { CatalogHit } from "@modules/store/types"

const PRODUCT_LIMIT = 12
const NOTE_LIMIT = 30

export const FINDER_PROMPT_TEXT =
  "Choose at least one fragrance family to see matching products."
export const FINDER_EMPTY_TEXT =
  "No products match all of these preferences. Try removing one."
export const FINDER_ERROR_TEXT =
  "We couldn't load products right now. Please try again."

const LINK =
  "inline-flex min-h-[44px] items-center rounded-soft underline underline-offset-4 hover:text-gold-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

/** A changed preference starts again from the first page. */
const PageReset = ({ signature }: { signature: string }) => {
  const { setIndexUiState } = useInstantSearch()
  const previous = useRef(signature)

  useEffect(() => {
    if (previous.current === signature) {
      return
    }
    previous.current = signature
    setIndexUiState((prev) => {
      if (prev.page === undefined) {
        return prev
      }
      const { page: _page, ...rest } = prev

      return rest
    })
  }, [signature, setIndexUiState])

  return null
}

const NotesGroup = ({
  state,
  onChange,
}: {
  state: FinderState
  onChange: (next: FinderState) => void
}) => {
  const { items } = useRefinementList({
    attribute: FINDER_NOTES_ATTRIBUTE,
    operator: "or",
    limit: NOTE_LIMIT,
    sortBy: ["count:desc", "name:asc"],
  })
  const groupRef = useRef<HTMLFieldSetElement>(null)
  const touched = useRef(false)

  // Selected notes are always listed (pressed) so they can be unticked even
  // when the current search has no notes facet; facet values that could not
  // round-trip through the URL are never offered.
  const labels = Array.from(
    new Set([
      ...state.notes,
      ...items.map((i) => i.label).filter(isFinderNote),
    ])
  )

  // A chip that unmounts after a toggle drops focus to <body>; hand it to the
  // group instead so keyboard users keep their place.
  useEffect(() => {
    if (
      touched.current &&
      groupRef.current &&
      document.activeElement === document.body
    ) {
      groupRef.current.focus()
    }
  })

  // Only offered when the facet has values or a note is selected. The widget
  // stays mounted from the start: adding it later would trigger a second
  // search when the first family is chosen.
  if (!state.families.length || !labels.length) {
    return null
  }

  return (
    <fieldset
      ref={groupRef}
      tabIndex={-1}
      data-testid="finder-notes"
      className="focus:outline-none"
    >
      <legend className="mb-3 font-serif text-xl font-light text-charcoal">
        Notes
      </legend>
      <div className="flex flex-wrap gap-2">
        {labels.map((note) => {
          const pressed = state.notes.includes(note)

          return (
            <button
              key={note}
              type="button"
              aria-pressed={pressed}
              className={chipClass(pressed)}
              onClick={() => {
                touched.current = true
                onChange({
                  ...state,
                  notes: pressed
                    ? state.notes.filter((n) => n !== note)
                    : [...state.notes, note],
                })
              }}
            >
              {note}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

const STATUS_STYLE = {
  idle: { id: "finder-status", cls: "" },
  count: { id: "finder-count", cls: "mb-6 text-sm text-warm-grey" },
  empty: { id: "finder-empty", cls: "py-8 text-charcoal" },
  error: { id: "finder-error", cls: "py-8 text-charcoal" },
} as const

/**
 * One live region for the count, the zero-match text and the failure text.
 * Every state renders this same element (a fixed position in the tree), so
 * assistive tech sees text change inside a region that never remounts.
 */
const Status = ({
  kind,
  text = "",
}: {
  kind: keyof typeof STATUS_STYLE
  text?: string
}) => (
  <p
    role="status"
    aria-live="polite"
    className={text ? STATUS_STYLE[kind].cls : ""}
    data-testid={STATUS_STYLE[kind].id}
  >
    {text}
  </p>
)

const ResultsBody = ({
  state,
  currencyCode,
}: {
  state: FinderState
  currencyCode: string
}) => {
  const { items } = useHits<CatalogHit>()
  // catchError: the failure is rendered from the hook state below, so the
  // error event needs a listener or InstantSearch rethrows it unhandled.
  const { status, results } = useInstantSearch({ catchError: true })
  const { isSearching, hasNoResultsYet } = useSearchSettled()

  if (!state.families.length) {
    return (
      <>
        <Status kind="idle" />
        <p className="py-8 text-warm-grey" data-testid="finder-prompt">
          {FINDER_PROMPT_TEXT}{" "}
          <LocalizedClientLink href="/fragrance" className={LINK}>
            Browse fragrance families
          </LocalizedClientLink>
        </p>
      </>
    )
  }

  if (status === "error") {
    return <Status kind="error" text={FINDER_ERROR_TEXT} />
  }

  if (hasNoResultsYet || isSearching) {
    return (
      <>
        <Status kind="idle" />
        <SkeletonProductGrid numberOfProducts={PRODUCT_LIMIT} />
      </>
    )
  }

  const total = results?.nbHits ?? items.length

  if (total === 0) {
    return <Status kind="empty" text={FINDER_EMPTY_TEXT} />
  }

  return (
    <>
      <Status
        kind="count"
        text={total === 1 ? "1 product" : `${total} products`}
      />
      <ul
        className="grid w-full grid-cols-2 gap-x-6 gap-y-8 medium:grid-cols-3"
        data-testid="products-list"
      >
        {items.map((hit) =>
          hit.handle ? (
            <li key={hit.objectID}>
              <CatalogCard hit={hit} currencyCode={currencyCode} view="grid" />
            </li>
          ) : null
        )}
      </ul>
    </>
  )
}

/**
 * The pagination widget stays mounted in every state: a widget added after
 * the first search triggers a second one, which the finder must not send.
 */
const Results = (props: { state: FinderState; currencyCode: string }) => (
  <>
    <ResultsBody {...props} />
    <SearchPagination />
  </>
)

const FragranceFinder = ({ currencyCode }: { currencyCode: string }) => {
  const [state, setState] = useState<FinderState>(EMPTY_FINDER_STATE)
  // The URL is only readable in the browser; nothing mounts until it has been.
  const [ready, setReady] = useState(false)
  const client = useMemo(
    () => createRequiredFilterSearchClient(FINDER_FAMILY_ATTRIBUTE),
    []
  )

  const readUrl = useCallback(
    () => parseFinderState(paramsFromSearch(window.location.search)),
    []
  )

  useEffect(() => {
    const first = readUrl()
    setState(first)
    setReady(true)

    const onPop = () => setState(readUrl())
    window.addEventListener("popstate", onPop)

    return () => window.removeEventListener("popstate", onPop)
  }, [readUrl])

  // A stable reference per selection, so unrelated renders never re-send it.
  const facetKey = JSON.stringify(finderToFacetFilters(state))
  const facetFilters = useMemo(
    () => JSON.parse(facetKey) as Array<string | string[]>,
    [facetKey]
  )

  const change = useCallback((next: FinderState) => {
    setState(next)
    const url = `${window.location.pathname}${serializeFinderState(next)}`

    if (url !== `${window.location.pathname}${window.location.search}`) {
      // replaceState: Back leaves the finder instead of walking through every
      // toggle, and the URL still restores the selection on reload.
      window.history.replaceState(null, "", url)
    }
  }, [])

  return (
    <div className="py-6 content-container" data-testid="finder-container">
      <SectionHeader as="h1" title="Fragrance finder" />
      <ReserveResultsSpace>
        {ready && (
          <InstantSearch
            indexName={PRODUCT_INDEX_NAME}
            searchClient={client as unknown as SearchClient}
            future={{ preserveSharedStateOnUnmount: true }}
          >
            {/* Constraint: Configure facetFilters merge by array index with any
                refinement widget that calls refine(), so the finder must never
                add one (the notes list below only reads items). */}
            {/* facetFilters is the filter input the Medusa adapter translates. */}
            <PageReset signature={facetKey} />
            <Configure
              hitsPerPage={PRODUCT_LIMIT}
              facetFilters={facetFilters}
            />
            <div className="flex flex-col gap-y-8 small:flex-row small:items-start small:gap-x-10">
              <aside
                aria-label="Preferences"
                className="small:w-[320px] small:shrink-0"
              >
                <FinderForm state={state} onChange={change}>
                  <NotesGroup state={state} onChange={change} />
                </FinderForm>
              </aside>
              <div className="w-full min-w-0">
                <Results state={state} currencyCode={currencyCode} />
              </div>
            </div>
          </InstantSearch>
        )}
      </ReserveResultsSpace>
    </div>
  )
}

export default FragranceFinder
