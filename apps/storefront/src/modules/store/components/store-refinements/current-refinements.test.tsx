// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, userEvent } from "../../../../test/render"
import CurrentRefinements from "./current-refinements"

const refine = vi.fn()
const clearAll = vi.fn()

vi.mock("@medusajs/icons", () => ({ XMarkMini: () => <svg /> }))
vi.mock("@lib/search-client", () => ({
  priceAttribute: (field: string, currency: string) => `${field}_${currency}`,
  indexedCurrency: (c: string) => c,
}))
vi.mock("react-instantsearch", () => ({
  useCurrentRefinements: () => ({
    items: [
      {
        refinements: [
          { attribute: "brand", label: "Dior", value: "Dior", type: "disjunctive" },
        ],
      },
    ],
    refine,
  }),
  useClearRefinements: () => ({ canRefine: true, refine: clearAll }),
}))

afterEach(cleanup)

describe("CurrentRefinements", () => {
  it("exposes a remove button named after the filter and refines on click", async () => {
    render(<CurrentRefinements currencyCode="usd" />)
    const remove = document.querySelector(
      '[aria-label="Remove filter Brand: Dior"]'
    ) as HTMLElement

    expect(remove).not.toBeNull()
    expect(remove.className).toContain("min-h-[44px]")
    await userEvent.click(remove)
    expect(refine).toHaveBeenCalled()

    await userEvent.click(
      document.querySelector("[data-testid=clear-refinements]") as HTMLElement
    )
    expect(clearAll).toHaveBeenCalled()
  })
})
