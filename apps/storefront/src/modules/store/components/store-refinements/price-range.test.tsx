// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"
import PriceRange from "./price-range"

vi.mock("react-instantsearch", () => ({
  useRange: () => ({
    start: [-Infinity, Infinity],
    range: { min: 10, max: 200 },
    canRefine: true,
    refine: () => {},
  }),
}))
vi.mock("@lib/search-client", () => ({
  priceAttribute: (field: string, currency: string) => `${field}_${currency}`,
  indexedCurrency: (currency: string) => currency,
}))

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})

afterEach(cleanup)

describe("PriceRange", () => {
  it("gives each thumb a 24px hit area around its 16px visual", () => {
    render(<PriceRange currencyCode="usd" />)
    const thumbs = Array.from(document.querySelectorAll("[role=slider]"))
    expect(thumbs).toHaveLength(2)
    for (const thumb of thumbs) {
      expect(thumb.className).toContain("h-4 w-4")
      expect(thumb.className).toContain("before:-inset-1")
    }
  })
})
