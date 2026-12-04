// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"

import SkeletonProductGrid from "./index"

afterEach(cleanup)

const all = (id: string) => document.querySelectorAll(`[data-testid=${id}]`)
const one = (id: string) => document.querySelector(`[data-testid=${id}]`)!

describe("SkeletonProductGrid", () => {
  it("renders catalog cards with brand, title, price and footer placeholders", () => {
    render(<SkeletonProductGrid numberOfProducts={2} variant="catalog" />)

    expect(all("skeleton-brand")).toHaveProperty("length", 2)
    expect(all("skeleton-title")).toHaveProperty("length", 2)
    expect(all("skeleton-price")).toHaveProperty("length", 2)
    expect(all("skeleton-footer")).toHaveProperty("length", 2)
    expect(all("skeleton-catalog-card")[0].getAttribute("aria-hidden")).toBe(
      "true"
    )
    expect(one("products-list-loader").className).toContain(
      "medium:grid-cols-4"
    )
  })

  it("uses the single column layout for the list view", () => {
    render(
      <SkeletonProductGrid numberOfProducts={1} variant="catalog" view="list" />
    )

    const list = one("products-list-loader")
    expect(list.className).toContain("grid-cols-1")
    expect(one("skeleton-catalog-card").innerHTML).toContain("w-2/5")
  })

  it("leaves the default skeleton unchanged", () => {
    render(<SkeletonProductGrid numberOfProducts={2} />)

    expect(all("skeleton-brand")).toHaveProperty("length", 0)
  })
})
