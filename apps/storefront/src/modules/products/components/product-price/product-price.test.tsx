// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { HttpTypes } from "@medusajs/types"
import { cleanup, render } from "../../../../test/render"
import ProductPrice from "./index"

afterEach(cleanup)

const make = (calculated: number, original: number, type: string) =>
  ({
    id: "p",
    variants: [
      {
        id: "v1",
        calculated_price: {
          calculated_amount: calculated,
          original_amount: original,
          currency_code: "usd",
          calculated_price: { price_list_type: type },
        },
      },
    ],
  }) as unknown as HttpTypes.StoreProduct

describe("ProductPrice", () => {
  it("renders the sale price and a struck-through original", () => {
    const { container } = render(
      <ProductPrice product={make(80, 100, "sale")} variant={undefined} />
    )
    const price = container.querySelector('[data-testid="product-price"]')
    const original = container.querySelector(
      '[data-testid="original-product-price"]'
    )
    expect(price?.textContent).toContain("80")
    expect(original?.textContent).toContain("100")
    expect(original?.className).toContain("line-through")
    expect(original?.className).toContain("text-warm-grey")
  })

  it("renders no original price for a regular price", () => {
    const { container } = render(
      <ProductPrice product={make(100, 100, "default")} variant={undefined} />
    )
    expect(
      container.querySelector('[data-testid="product-price"]')
    ).not.toBeNull()
    expect(
      container.querySelector('[data-testid="original-product-price"]')
    ).toBeNull()
  })
})
