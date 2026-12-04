// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"

import ProductRail from "./index"

afterEach(cleanup)

describe("ProductRail", () => {
  it("renders children inside a ul", () => {
    const { container } = render(
      <ProductRail>
        <li>a</li>
        <li>b</li>
      </ProductRail>
    )
    const rail = container.querySelector('ul[data-testid="product-rail"]')
    expect(rail?.querySelectorAll("li")).toHaveLength(2)
    expect(rail?.hasAttribute("tabindex")).toBe(false)
  })

  it("is a snap scroller on small screens and a grid from small", () => {
    const { container } = render(
      <ProductRail>
        <li>a</li>
      </ProductRail>
    )
    const cls = container.querySelector("ul")?.className ?? ""
    expect(cls).toContain("overflow-x-auto")
    expect(cls).toContain("snap-x")
    expect(cls).toContain("small:grid-cols-4")
    // small and lg are both 1024px: mixing them lets CSS order pick the winner
    expect(cls).not.toMatch(/(^|\s)lg:/)
  })

  it("steps the card basis 70% / 45% from xsmall / 30% from md, auto from small", () => {
    const { container } = render(
      <ProductRail>
        <li>a</li>
      </ProductRail>
    )
    const cls = (container.querySelector("ul")?.className ?? "").split(/\s+/)
    expect(cls).toContain("[&>li]:basis-[70%]")
    expect(cls).toContain("xsmall:[&>li]:basis-[45%]")
    expect(cls).toContain("md:[&>li]:basis-[30%]")
    expect(cls).toContain("small:[&>li]:basis-auto")
  })
})
