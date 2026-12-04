// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { HttpTypes } from "@medusajs/types"
import { cleanup, render } from "../../../../test/render"
import ProductInfo from "./index"

afterEach(cleanup)

const product = {
  id: "p",
  title: "Khamrah",
  description: "Warm and sweet",
} as HttpTypes.StoreProduct

describe("ProductInfo", () => {
  it("links the brand only when brandHref is set", () => {
    const { container } = render(
      <ProductInfo product={product} brand="Lattafa" brandHref="/brands/lattafa" />
    )
    const link = container.querySelector("a")
    expect(link?.textContent).toBe("Lattafa")
    expect(link?.getAttribute("href")).toContain("/brands/lattafa")
  })

  it("renders brand as plain text without href", () => {
    const { container } = render(
      <ProductInfo product={product} brand="Lattafa" brandHref={null} />
    )
    expect(container.querySelector("a")).toBeNull()
    expect(container.textContent).toContain("Lattafa")
  })

  it("renders title, summary and description; no brand when null", () => {
    const { container } = render(
      <ProductInfo
        product={product}
        brand={null}
        brandHref={null}
        summary={<span data-testid="sum">4.5</span>}
      />
    )
    expect(
      container.querySelector('[data-testid="product-title"]')?.textContent
    ).toBe("Khamrah")
    expect(container.querySelector('[data-testid="sum"]')).not.toBeNull()
    expect(container.textContent).toContain("Warm and sweet")
  })

  it("renders the title as an h1 that is light, not semibold", () => {
    const { container } = render(
      <ProductInfo product={product} brand={null} brandHref={null} />
    )
    const h1 = container.querySelector("h1")
    expect(h1?.getAttribute("data-testid")).toBe("product-title")
    expect(h1?.className).toContain("font-light")
    expect(h1?.className).not.toContain("font-semibold")
  })

  it("renders the brand as a span with the test id when unlinked", () => {
    const { container } = render(
      <ProductInfo product={product} brand="Lattafa" brandHref={null} />
    )
    const el = container.querySelector('[data-testid="product-brand"]')
    expect(el?.tagName).toBe("SPAN")
    const linked = render(
      <ProductInfo product={product} brand="Lattafa" brandHref="/b/l" />
    ).container.querySelector('[data-testid="product-brand"]')
    expect(linked?.tagName).toBe("A")
  })

  it("renders no description element without a description", () => {
    const { container } = render(
      <ProductInfo
        product={{ ...product, description: null } as HttpTypes.StoreProduct}
        brand={null}
        brandHref={null}
      />
    )
    expect(
      container.querySelector('[data-testid="product-description"]')
    ).toBeNull()
  })
})
