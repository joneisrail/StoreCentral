// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const listProducts = vi.fn()
vi.mock("@lib/data/products", () => ({
  listProducts: (...a: unknown[]) => listProducts(...a),
}))
vi.mock("@lib/data/regions", () => ({
  getRegion: vi.fn().mockResolvedValue({ id: "reg_1" }),
}))
vi.mock("@modules/products/components/product-preview", () => ({
  default: ({ product }: { product: { id: string; title: string } }) => (
    <div data-testid="card">{product.title}</div>
  ),
}))

import WishlistGrid from "./index"

beforeEach(() => listProducts.mockReset())
afterEach(() => cleanup())

describe("WishlistGrid", () => {
  it("shows the empty state without fetching products", async () => {
    render(await WishlistGrid({ productIds: [], countryCode: "us" }))
    expect(document.body.textContent).toBe("Your wishlist is empty.")
    expect(listProducts).not.toHaveBeenCalled()
  })

  it("renders saved products in saved order and skips missing ones", async () => {
    listProducts.mockResolvedValue({
      response: {
        products: [
          { id: "b", title: "Bravo" },
          { id: "a", title: "Alpha" },
        ],
        count: 2,
      },
    })
    render(
      await WishlistGrid({
        productIds: ["a", "gone", "b"],
        countryCode: "us",
      })
    )
    const cards = Array.from(document.querySelectorAll('[data-testid="card"]'))
    expect(cards.map((c) => c.textContent)).toEqual(["Alpha", "Bravo"])
  })

  it("shows the empty state when no saved product exists any more", async () => {
    listProducts.mockResolvedValue({ response: { products: [], count: 0 } })
    render(await WishlistGrid({ productIds: ["gone"], countryCode: "us" }))
    expect(document.body.textContent).toBe("Your wishlist is empty.")
  })
})

vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: vi.fn(),
  toggleWishlistAction: vi.fn(),
  mergeGuestWishlistAction: vi.fn(),
}))
