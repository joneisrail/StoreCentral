// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, userEvent } from "../../../../test/render"
import StoreHits from "./index"

const setIndexUiState = vi.fn()
let indexUiState: Record<string, unknown> = {}
let hitItems: unknown[] = []
const cardProps: Array<Record<string, unknown>> = []
const skeletonProps: Array<Record<string, unknown>> = []
let initialLoad = false

vi.mock("react-instantsearch", () => ({
  useHits: () => ({ items: hitItems }),
  useInstantSearch: () => ({
    status: "idle",
    error: undefined,
    indexUiState,
    setIndexUiState,
  }),
}))
vi.mock("@lib/hooks/use-search-settled", () => ({
  default: () => ({ isSearching: false, hasNoResultsYet: initialLoad }),
}))
vi.mock("./pagination", () => ({ default: () => null }))
vi.mock("./catalog-card", () => ({
  default: (props: Record<string, unknown>) => {
    cardProps.push(props)
    return null
  },
}))
vi.mock("@modules/skeletons/templates/skeleton-product-grid", () => ({
  default: (props: Record<string, unknown>) => {
    skeletonProps.push(props)
    return null
  },
}))

beforeEach(() => {
  setIndexUiState.mockReset()
  indexUiState = {}
  hitItems = []
  cardProps.length = 0
  skeletonProps.length = 0
  initialLoad = false
})
afterEach(cleanup)

const clear = () =>
  document.querySelector("[data-testid=no-products-clear]") as HTMLElement

const reset = () => {
  const updater = setIndexUiState.mock.calls[0][0] as (
    prev: Record<string, unknown>
  ) => Record<string, unknown>
  return updater
}

describe("StoreHits empty state", () => {
  it("shows the message and a Clear filters that drops filters, query and page", async () => {
    indexUiState = { query: "zzz", page: 9 }
    render(<StoreHits hitsPerPage={12} currencyCode="usd" />)

    expect(
      document.querySelector("[data-testid=no-products]")?.textContent
    ).toBe("No products matched these filters.")
    expect(clear().textContent).toBe("Clear filters")
    await userEvent.click(clear())

    expect(
      reset()({
        query: "zzz",
        page: 9,
        sortBy: "s",
        configure: { hitsPerPage: 12 },
        refinementList: { brand: ["A"] },
      })
    ).toEqual({ sortBy: "s", configure: { hitsPerPage: 12 } })
  })

  it("resets a page beyond the last one when nothing else is set", async () => {
    indexUiState = { page: 40 }
    render(<StoreHits hitsPerPage={12} currencyCode="usd" />)
    await userEvent.click(clear())

    expect(reset()({ page: 40 })).toEqual({})
  })
})

describe("StoreHits above-the-fold images", () => {
  it("marks only the first four cards as priority", () => {
    hitItems = Array.from({ length: 12 }, (_, i) => ({
      objectID: `p${i}`,
      handle: `h${i}`,
    }))
    render(<StoreHits hitsPerPage={12} currencyCode="usd" />)

    expect(cardProps.map((p) => Boolean(p.priority))).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ])
  })
})

describe("StoreHits loading skeleton", () => {
  it("renders the catalog skeleton for the current view with a pagination placeholder", () => {
    initialLoad = true
    render(<StoreHits hitsPerPage={12} currencyCode="usd" view="list" />)

    expect(skeletonProps[0]).toMatchObject({
      numberOfProducts: 12,
      variant: "catalog",
      view: "list",
    })
    expect(
      document.querySelector("[data-testid=pagination-skeleton]")?.className
    ).toContain("mt-12 h-11")
  })
})
