// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../test/render"

import {
  FamilySkeleton,
  ProductSectionSkeleton,
  RibbonSkeleton,
  TileSkeleton,
} from "./home-skeleton"

afterEach(cleanup)

describe("home skeletons match the final heights", () => {
  it("renders product skeleton cards as li items inside the shared rail", () => {
    const { container } = render(<ProductSectionSkeleton />)
    const rail = container.querySelector('ul[data-testid="product-rail"]')!
    expect(rail).not.toBeNull()
    const cards = rail.querySelectorAll(
      ':scope > li[data-testid="product-card-skeleton"]'
    )
    expect(cards).toHaveLength(8)
    expect(rail.className).toContain("overflow-x-auto")
    expect(rail.className).toContain("small:grid-cols-4")
  })

  it("uses the real section header height in all three section skeletons", () => {
    const sections = [
      render(<ProductSectionSkeleton />).container,
      render(<TileSkeleton />).container,
      render(<FamilySkeleton />).container,
    ]
    for (const c of sections) {
      const header = c.querySelector("section > div")!
      expect(header.className).toContain("mb-8")
      expect(header.className).toContain("h-[65px]")
      expect(header.className).toContain("small:h-[57px]")
    }
  })

  it("sizes the ribbon and family tiles from measurements", () => {
    const ribbon = render(<RibbonSkeleton />).container.firstElementChild!
    expect(ribbon.className).toContain("h-[62px]")
    const tile = render(<FamilySkeleton />).container.querySelector(
      '[data-testid="family-skeleton"] .grid > div'
    )!
    expect(tile.className).toContain("h-[102px]")
  })
})
