// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"
import SkeletonRelatedProducts from "./index"

afterEach(cleanup)

describe("SkeletonRelatedProducts", () => {
  it("renders a hidden eight-card rail matching the loaded section", () => {
    const { container } = render(<SkeletonRelatedProducts />)
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
      "true"
    )
    expect(
      container.querySelectorAll('[data-testid="skeleton-related-rail"] > li')
    ).toHaveLength(8)
  })
})
