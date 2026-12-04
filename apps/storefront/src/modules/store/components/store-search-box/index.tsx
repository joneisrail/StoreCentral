"use client"

import { MagnifyingGlass, XMarkMini } from "@medusajs/icons"
import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchBox } from "react-instantsearch"

const DEBOUNCE_MS = 250

/**
 * Free-text search over the listing, refining the same InstantSearch state the
 * sidebar filters do. The input is held locally so typing stays responsive
 * while the query itself is debounced.
 */
const StoreSearchBox = () => {
  const timer = useRef<number | undefined>(undefined)

  const queryHook = useCallback(
    (nextQuery: string, search: (value: string) => void) => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => search(nextQuery), DEBOUNCE_MS)
    },
    []
  )

  const { query, refine } = useSearchBox({ queryHook })
  const [inputValue, setInputValue] = useState(query)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Follow the query when it changes elsewhere — cleared with the filters, or
  // arriving from the URL on load, which `routing` restores after mount.
  useEffect(() => {
    setInputValue(query)
  }, [query])

  const clear = () => {
    window.clearTimeout(timer.current)
    setInputValue("")
    refine("")
  }

  return (
    <div className="mb-6 flex min-h-[44px] items-center gap-x-3 rounded-soft border border-line-strong bg-paper px-3 focus-within:ring-2 focus-within:ring-gold-deep focus-within:ring-offset-2 focus-within:ring-offset-ivory">
      <MagnifyingGlass aria-hidden="true" className="shrink-0 text-warm-grey" />
      <input
        type="search"
        value={inputValue}
        onChange={(event) => {
          setInputValue(event.target.value)
          refine(event.target.value)
        }}
        placeholder="Search products"
        aria-label="Search products"
        className="txt-medium min-h-[44px] w-full bg-transparent py-2 text-charcoal outline-none placeholder:text-warm-grey [&::-webkit-search-cancel-button]:hidden"
        data-testid="store-search-input"
      />
      {inputValue && (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-soft text-warm-grey hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep"
          data-testid="store-search-clear"
        >
          <XMarkMini aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export default StoreSearchBox
