// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../test/render"
import { renderToString } from "react-dom/server"
import StoreTemplate from "./index"

vi.mock("@lib/search-client", () => ({
  PRODUCT_INDEX_NAME: "product",
  searchClient: {},
  priceAttribute: (field: string, currency: string) => `${field}_${currency}`,
}))
const searchRendersChildren = vi.hoisted(() => ({ value: true }))
vi.mock("react-instantsearch", () => ({
  InstantSearch: ({ children }: { children: React.ReactNode }) =>
    searchRendersChildren.value ? <>{children}</> : null,
  Configure: () => null,
  useInstantSearch: () => ({ status: "idle", results: { nbHits: 5 } }),
}))
vi.mock("instantsearch.js/es/lib/routers", () => ({ history: () => ({}) }))
vi.mock("@modules/store/components/store-hits", () => ({
  default: ({ view }: { view: string }) => <div data-testid="hits" data-view={view} />,
}))
vi.mock("@modules/store/components/store-refinements", () => ({ default: () => null }))
vi.mock("@modules/store/components/store-refinements/current-refinements", () => ({ default: () => null }))
vi.mock("@modules/store/components/store-refinements/filter-drawer", () => ({ default: () => null }))
vi.mock("@modules/store/components/store-refinements/sort-select", () => ({ default: () => null }))
vi.mock("@modules/store/components/store-search-box", () => ({ default: () => null }))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

beforeEach(() => window.history.replaceState(null, "", "/store"))
afterEach(cleanup)

const hitsView = () =>
  document.querySelector("[data-testid=hits]")?.getAttribute("data-view")
const toggle = (label: string) =>
  document.querySelector(`[aria-label="${label}"]`) as HTMLElement

describe("StoreTemplate server render", () => {
  it("includes the reserve even though InstantSearch renders nothing on the server", () => {
    searchRendersChildren.value = false
    const html = renderToString(<StoreTemplate currencyCode="usd" />)
    searchRendersChildren.value = true
    expect(html).toContain("min-h-[100svh]")
    expect(html).not.toContain('data-testid="hits"')
  })
})

describe("StoreTemplate view wiring", () => {
  it("keeps the viewport-high minimum once results have settled", () => {
    render(<StoreTemplate currencyCode="usd" />)
    const col = document.querySelector("[data-testid=results-reserve]")
    expect(col?.querySelector("[data-testid=hits]")).not.toBeNull()
    expect(col?.className).toContain("min-h-[100svh]")
  })

  it("writes and removes view in the URL when toggled", async () => {
    const spy = vi.spyOn(window.history, "replaceState")
    render(<StoreTemplate currencyCode="usd" />)

    await userEvent.click(toggle("List view"))
    expect(hitsView()).toBe("list")
    expect(spy.mock.calls.at(-1)?.[2]).toContain("view=list")
    expect(window.location.search).toBe("?view=list")

    await userEvent.click(toggle("Grid view"))
    expect(hitsView()).toBe("grid")
    expect(window.location.search).toBe("")
    spy.mockRestore()
  })

  it("restores the view from the URL on popstate", async () => {
    render(<StoreTemplate currencyCode="usd" />)
    expect(hitsView()).toBe("grid")

    window.history.replaceState(null, "", "/store?view=list")
    await act(async () => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(hitsView()).toBe("list")
  })

  it("starts in list view when the URL asks for it", () => {
    window.history.replaceState(null, "", "/store?view=list")
    render(<StoreTemplate currencyCode="usd" />)
    expect(hitsView()).toBe("list")
  })
})

describe("StoreTemplate toolbar at 320px", () => {
  it("lets the sort and view controls wrap instead of overflowing the viewport", () => {
    render(<StoreTemplate currencyCode="usd" />)
    const group = document
      .querySelector("[data-testid=view-toggle]")
      ?.parentElement as HTMLElement
    expect(group.className).toContain("flex-wrap")
    expect(group.className).toContain("min-w-0")
  })
})

describe("StoreTemplate toolbar landmarks", () => {
  it("renders a serif light h1 and a hairline toolbar with a polite result count", () => {
    render(<StoreTemplate currencyCode="usd" />)
    const h1 = document.querySelector("h1") as HTMLElement
    expect(h1.className).toContain("font-serif")
    expect(h1.className).toContain("font-light")

    const count = document.querySelector("[data-testid=result-count]") as HTMLElement
    expect(count.getAttribute("aria-live")).toBe("polite")
    expect(count.textContent).toBe("5 products")
    expect(count.parentElement?.className).toContain("border-y")
    expect(count.parentElement?.className).toContain("border-line")
  })
})
